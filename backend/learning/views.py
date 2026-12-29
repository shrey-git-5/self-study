from typing import Any

from django.db.models import Count, Max, OuterRef, Prefetch, Q, QuerySet, Subquery, Sum
from django.db.models.functions import Coalesce
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.generics import (
    GenericAPIView,
    ListCreateAPIView,
    RetrieveDestroyAPIView,
    RetrieveUpdateAPIView,
    RetrieveUpdateDestroyAPIView,
)
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import BaseSerializer

from ai.jobs import fail_stale_jobs
from ai.serializers import GenerationJobSerializer
from learning import paths
from learning.models import Goal, LearnerDefaults, LearnerProfile, Lesson, Module, Path
from learning.schedule import build_schedule
from learning.serializers import (
    ChangeRequestSerializer,
    GoalPaceSerializer,
    GoalSerializer,
    LearnerDefaultsSerializer,
    LearnerProfileSerializer,
    LessonSerializer,
    ModuleSerializer,
    OrderSerializer,
    PathSerializer,
    ScheduleQuerySerializer,
    ScheduleSerializer,
)

EDITABLE = (Path.Status.DRAFT, Path.Status.ACTIVE)


class NotADraft(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Only a draft can be accepted."


def with_current_paths(goals: QuerySet[Goal]) -> QuerySet[Goal]:
    lessons = Lesson.objects.filter(module__path=OuterRef("pk")).order_by()
    counted = lessons.values("module__path").annotate(count=Count("pk")).values("count")
    done = Q(progress__completed_at__isnull=False)
    following = lessons.exclude(done).order_by("module__position", "position")
    summaries = (
        Path.objects.filter(status__in=EDITABLE)
        .annotate(
            total_minutes=Sum("modules__lessons__estimated_minutes", default=0),
            lesson_count=Coalesce(Subquery(counted), 0),
            completed_count=Coalesce(Subquery(counted.filter(done)), 0),
            opened_at=Max("modules__lessons__progress__opened_at"),
            next_lesson_id=Subquery(following.values("pk")[:1]),
            next_lesson_title=Subquery(following.values("title")[:1]),
        )
        .prefetch_related(
            Prefetch(
                "modules",
                Module.objects.annotate(minutes=Sum("lessons__estimated_minutes", default=0)),
                to_attr="sized_modules",
            )
        )
        .order_by("status")
    )
    return goals.prefetch_related(Prefetch("paths", summaries, to_attr="current_paths"))


class LearnerDefaultsView(RetrieveUpdateAPIView[LearnerDefaults]):
    serializer_class = LearnerDefaultsSerializer
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self) -> LearnerDefaults:
        user = self.request.user
        # Not saved on read. The first change or goal creates the row.
        return LearnerDefaults.objects.filter(user=user.pk).first() or LearnerDefaults(
            user_id=user.pk
        )


class LearnerProfileView(RetrieveUpdateAPIView[LearnerProfile]):
    """The first-time questions, saved after each step, and the learner's saved topics."""

    serializer_class = LearnerProfileSerializer
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self) -> LearnerProfile:
        assert self.request.user.is_authenticated  # noqa: S101  guaranteed by the default permission
        user_id = self.request.user.pk
        if self.request.method == "PATCH":
            return LearnerProfile.objects.get_or_create(user_id=user_id)[0]
        return LearnerProfile.objects.filter(user=user_id).first() or LearnerProfile(
            user_id=user_id
        )


class _GoalMixin(GenericAPIView[Goal]):
    serializer_class = GoalSerializer
    queryset = Goal.objects.none()

    def get_queryset(self) -> QuerySet[Goal]:
        goals = Goal.objects.filter(user=self.request.user.pk).order_by("-created_at", "-id")
        return with_current_paths(goals)


class GoalListView(_GoalMixin, ListCreateAPIView[Goal]):
    def list(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        fail_stale_jobs()
        page = self.paginate_queryset(self.get_queryset()) or []
        context = {**self.get_serializer_context(), "jobs": paths.latest_jobs(page)}
        return self.get_paginated_response(GoalSerializer(page, many=True, context=context).data)

    def perform_create(self, serializer: BaseSerializer[Goal]) -> None:
        goal = serializer.save(user=self.request.user)
        goal.current_paths = []  # type: ignore[attr-defined]  # set by with_current_paths


class GoalView(_GoalMixin, RetrieveDestroyAPIView[Goal]):
    """Deleting a goal also deletes its paths."""

    def retrieve(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        # The job is read before the paths. In the other order, one that finishes in between
        # would be reported as done, without the path it made.
        jobs = paths.latest_jobs([Goal(pk=kwargs["pk"], user_id=request.user.pk)])
        context = {**self.get_serializer_context(), "jobs": jobs}
        return Response(GoalSerializer(self.get_object(), context=context).data)

    @extend_schema(request=GoalPaceSerializer, responses=GoalPaceSerializer)
    def patch(self, request: Request, pk: int) -> Response:
        body = GoalPaceSerializer(self.get_object(), data=request.data)
        body.is_valid(raise_exception=True)
        body.save()
        return Response(body.data)


class GoalPathView(GenericAPIView[Goal]):
    """Generate a draft path for a goal, replacing any draft it already has."""

    queryset = Goal.objects.none()

    def get_queryset(self) -> QuerySet[Goal]:
        return Goal.objects.filter(user=self.request.user.pk).select_related("user")

    @extend_schema(request=ChangeRequestSerializer, responses={202: GenerationJobSerializer})
    def post(self, request: Request, pk: int) -> Response:
        goal = self.get_object()
        body = ChangeRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        job = paths.start_generation(goal, body.validated_data["change_request"])
        return Response(GenerationJobSerializer(job).data, status=status.HTTP_202_ACCEPTED)


class _PathMixin(GenericAPIView[Path]):
    serializer_class: type[BaseSerializer[Any]] = PathSerializer
    queryset = Path.objects.none()

    def get_queryset(self) -> QuerySet[Path]:
        return (
            Path.objects.filter(user=self.request.user.pk, status__in=EDITABLE)
            .select_related("user")
            .prefetch_related(
                "modules__lessons__progress",
                "modules__requires",
                Prefetch("goal", with_current_paths(Goal.objects.all())),
            )
        )

    def path_response(self, pk: int) -> Response:
        """The whole path, read again after a change."""
        return Response(PathSerializer(self.get_queryset().get(pk=pk)).data)


class PathView(_PathMixin, RetrieveUpdateDestroyAPIView[Path]):
    http_method_names = ("get", "patch", "delete", "head", "options")


class PathAcceptView(_PathMixin):
    @extend_schema(request=None, responses=PathSerializer)
    def post(self, request: Request, pk: int) -> Response:
        path = self.get_object()
        if path.status != Path.Status.DRAFT:
            raise NotADraft
        paths.accept(path)
        return self.path_response(path.pk)


class PathOrderView(_PathMixin):
    @extend_schema(request=OrderSerializer, responses=PathSerializer)
    def put(self, request: Request, pk: int) -> Response:
        path = self.get_object()
        body = OrderSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        paths.reorder(path, body.validated_data["modules"])
        return self.path_response(path.pk)


class PathScheduleView(_PathMixin):
    @extend_schema(
        parameters=[OpenApiParameter("start", str, required=True)], responses=ScheduleSerializer
    )
    def get(self, request: Request, pk: int) -> Response:
        path = self.get_object()
        query = ScheduleQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        lessons = [lesson for module in path.modules.all() for lesson in module.lessons.all()]
        schedule = build_schedule(
            lessons, path.goal.daily_minutes, query.validated_data["start"], path.goal.target_date
        )
        return Response(ScheduleSerializer(schedule).data)


class PathModulesView(_PathMixin):
    @extend_schema(request=ModuleSerializer, responses={201: ModuleSerializer})
    def post(self, request: Request, pk: int) -> Response:
        path = self.get_object()
        body = ModuleSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        module = paths.add_module(path, **body.validated_data)
        return Response(ModuleSerializer(module).data, status=status.HTTP_201_CREATED)


class ModuleView(RetrieveUpdateDestroyAPIView[Module]):
    serializer_class = ModuleSerializer
    queryset = Module.objects.none()
    http_method_names = ("get", "patch", "delete", "head", "options")

    def get_queryset(self) -> QuerySet[Module]:
        return Module.objects.filter(
            user=self.request.user.pk, path__status__in=EDITABLE
        ).prefetch_related("lessons__progress", "requires")


class ModuleLessonsView(GenericAPIView[Module]):
    queryset = Module.objects.none()

    def get_queryset(self) -> QuerySet[Module]:
        return Module.objects.filter(
            user=self.request.user.pk, path__status__in=EDITABLE
        ).select_related("user")

    @extend_schema(request=LessonSerializer, responses={201: LessonSerializer})
    def post(self, request: Request, pk: int) -> Response:
        module = self.get_object()
        body = LessonSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        lesson = paths.add_lesson(module, **body.validated_data)
        return Response(LessonSerializer(lesson).data, status=status.HTTP_201_CREATED)


class LessonView(RetrieveUpdateDestroyAPIView[Lesson]):
    serializer_class = LessonSerializer
    queryset = Lesson.objects.none()
    http_method_names = ("get", "patch", "delete", "head", "options")

    def get_queryset(self) -> QuerySet[Lesson]:
        return Lesson.objects.filter(user=self.request.user.pk, module__path__status__in=EDITABLE)
