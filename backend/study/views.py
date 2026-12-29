from typing import Any

from django.db.models import Exists, OuterRef, QuerySet, Subquery
from django.http import HttpResponse
from django.utils import timezone
from django.utils.http import content_disposition_header
from django.utils.text import slugify
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import DestroyAPIView, GenericAPIView, ListAPIView, RetrieveAPIView
from rest_framework.request import Request
from rest_framework.response import Response

from ai.exceptions import CodedError
from ai.jobs import fail_stale_jobs, latest_job
from ai.models import GenerationJob
from ai.provider import VideoInput
from ai.serializers import GenerationJobSerializer
from learning.models import Lesson, LessonProgress, Path
from learning.views import EDITABLE
from study import asking, handwriting, notes, testing
from study.models import KnowledgeTest, OwnNote, Question, VideoNotes
from study.serializers import (
    AnswersSerializer,
    ChooseVideoSerializer,
    KnowledgeTestSerializer,
    LessonVideoSerializer,
    NotesLibrarySerializer,
    OwnNoteSerializer,
    PathTestSerializer,
    ProgressSerializer,
    QuestionSerializer,
    TestSummarySerializer,
    VideoLookupSerializer,
    VideoNotesSerializer,
    VideoSerializer,
)
from videos import finding, youtube
from videos.models import LessonVideo, Video

Kind = GenerationJob.Kind
MAX_OWN_NOTES = 200


class YouTubeDown(CodedError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    message = "YouTube did not respond. Try again in a few minutes."
    code = "youtube_unavailable"


class SearchesUsedUp(CodedError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    message = "Today's YouTube searches are used up. Paste a video link, or try again tomorrow."
    code = "youtube_limit"


def _job(job: GenerationJob | None) -> dict[str, Any] | None:
    return dict(GenerationJobSerializer(job).data) if job else None


def _accepted(job: GenerationJob) -> Response:
    return Response(_job(job), status=status.HTTP_202_ACCEPTED)


class _LessonMixin(GenericAPIView[Lesson]):
    queryset = Lesson.objects.none()

    def get_queryset(self) -> QuerySet[Lesson]:
        return Lesson.objects.filter(
            user=self.request.user.pk, module__path__status__in=EDITABLE
        ).select_related("user", "module__path__goal")


def chosen_video(lesson: Lesson) -> Video | None:
    chosen = lesson.videos.filter(is_chosen=True).select_related("video").first()
    return chosen.video if chosen else None


class LessonStudyView(_LessonMixin):
    """Everything on the lesson page, so that one request shows the state of every job."""

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request: Request, pk: int) -> Response:
        fail_stale_jobs()
        lesson = self.get_object()
        user_id = lesson.user_id
        video = chosen_video(lesson)
        # Jobs are read before their results. In the other order, one that finishes in between
        # would be reported as done, without what it made.
        videos_job = latest_job(user_id, Kind.LESSON_VIDEOS, lesson.pk)
        notes_job = latest_job(user_id, Kind.VIDEO_NOTES, video.pk) if video else None
        last_question = lesson.questions.last()
        answer_job = (
            latest_job(user_id, Kind.ANSWER, last_question.pk)
            if last_question and not last_question.answer
            else None
        )
        test = lesson.tests.order_by("-pk").first()
        test_job = latest_job(user_id, Kind.TEST, test.pk) if test else None
        if test:
            test.refresh_from_db()
        progress = LessonProgress.objects.filter(lesson=lesson).first()
        found = notes.notes_for(lesson, video)
        suggestions = lesson.videos.select_related("video")
        return Response(
            {
                "lesson": {
                    "id": lesson.pk,
                    "title": lesson.title,
                    "kind": lesson.kind,
                    "description": lesson.description,
                    "estimated_minutes": lesson.estimated_minutes,
                    "level": lesson.module.level,
                    "path_id": lesson.module.path_id,
                    "area": lesson.module.path.goal.area,
                },
                "progress": {
                    "position_seconds": progress.position_seconds if progress else 0,
                    "completed": bool(progress and progress.completed_at),
                },
                "videos": LessonVideoSerializer(suggestions, many=True).data,
                "notes": VideoNotesSerializer(found).data if found else None,
                "notes_max_seconds": VideoInput.MAX_SECONDS,
                "own_notes": OwnNoteSerializer(
                    lesson.own_notes.select_related("video"), many=True
                ).data,
                "questions": QuestionSerializer(
                    lesson.questions.select_related("video"), many=True
                ).data,
                "test": TestSummarySerializer(test).data if test else None,
                "jobs": {
                    "videos": _job(videos_job),
                    "notes": _job(notes_job),
                    "answer": _job(answer_job),
                    "test": _job(test_job),
                },
            }
        )


class LessonProgressView(_LessonMixin):
    @extend_schema(request=ProgressSerializer, responses={204: None})
    def put(self, request: Request, pk: int) -> Response:
        """Opening a lesson sends an empty body, which only records when it was opened."""
        lesson = self.get_object()
        body = ProgressSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        changes: dict[str, Any] = {"opened_at": timezone.now()}
        if "position_seconds" in body.validated_data:
            changes["position_seconds"] = body.validated_data["position_seconds"]
        if "completed" in body.validated_data:
            changes["completed_at"] = timezone.now() if body.validated_data["completed"] else None
        LessonProgress.objects.update_or_create(
            lesson=lesson, defaults=changes, create_defaults={**changes, "user": lesson.user}
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class LessonVideosView(_LessonMixin):
    @extend_schema(request=None, responses={202: GenerationJobSerializer})
    def post(self, request: Request, pk: int) -> Response:
        return _accepted(finding.start(self.get_object()))


class LessonVideoChoiceView(_LessonMixin):
    @extend_schema(request=ChooseVideoSerializer, responses={204: None})
    def put(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        body = ChooseVideoSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        video = Video.objects.filter(youtube_id=body.validated_data["youtube_id"]).first()
        if not video:
            raise ValidationError({"detail": "Search for this video first."})
        if video != chosen_video(lesson):
            finding.choose(lesson, video)
            # The saved place belongs to the video before.
            LessonProgress.objects.filter(lesson=lesson).update(position_seconds=0)
        return Response(status=status.HTTP_204_NO_CONTENT)


class VideoSearchView(_LessonMixin):
    """The learner's own search, or a pasted link. YouTube's results, in YouTube's order."""

    @extend_schema(parameters=[VideoLookupSerializer], responses=VideoSerializer(many=True))
    def get(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        query = VideoLookupSerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        finding.require_youtube()
        language = lesson.module.path.goal.language
        try:
            found = finding.look_up(query.validated_data["q"], language)
        except youtube.SearchLimitReached as error:
            raise SearchesUsedUp from error
        except youtube.YouTubeUnavailable as error:
            raise YouTubeDown from error
        return Response(VideoSerializer(found, many=True).data)


class LessonNotesView(_LessonMixin):
    @extend_schema(request=None, responses={202: GenerationJobSerializer})
    def post(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        video = chosen_video(lesson)
        if not video:
            raise ValidationError({"detail": "Choose a video first."})
        if video.seconds > VideoInput.MAX_SECONDS:
            minutes = VideoInput.MAX_SECONDS // 60
            raise ValidationError(
                {"detail": f"Summary and notes work for videos of up to {minutes} minutes."}
            )
        found = notes.notes_for(lesson, video)
        if found and not found.outdated:
            # Another learner's request, or an earlier one, already made them.
            return Response(None)
        return _accepted(notes.start(lesson, video))


def _pdf(request: Request, content: bytes, title: str) -> HttpResponse:
    name = f"{slugify(title, allow_unicode=True) or 'lesson'}-notes.pdf"
    return HttpResponse(
        content,
        content_type="application/pdf",
        headers={
            "Content-Disposition": content_disposition_header("download" in request.GET, name),
            "Cache-Control": "private, no-store",
        },
    )


class LessonNotesPdfView(_LessonMixin):
    @extend_schema(
        parameters=[OpenApiParameter("download", bool)],
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    def get(self, request: Request, pk: int) -> HttpResponse:
        lesson = self.get_object()
        found = notes.notes_for(lesson, chosen_video(lesson))
        if not found:
            raise NotFound
        return _pdf(request, handwriting.pdf(found, lesson.title), lesson.title)


class LessonOwnNotesView(_LessonMixin):
    @extend_schema(request=OwnNoteSerializer, responses={201: OwnNoteSerializer})
    def post(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        body = OwnNoteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        if lesson.own_notes.count() >= MAX_OWN_NOTES:
            raise ValidationError(
                {"detail": f"A lesson can have at most {MAX_OWN_NOTES} of your notes."}
            )
        note = body.save(user=lesson.user, lesson=lesson, video=chosen_video(lesson))
        return Response(OwnNoteSerializer(note).data, status=status.HTTP_201_CREATED)


class OwnNoteView(DestroyAPIView[OwnNote]):
    serializer_class = OwnNoteSerializer
    queryset = OwnNote.objects.none()

    def get_queryset(self) -> QuerySet[OwnNote]:
        return OwnNote.objects.filter(user=self.request.user.pk)


class LessonQuestionsView(_LessonMixin):
    @extend_schema(request=QuestionSerializer, responses={202: GenerationJobSerializer})
    def post(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        body = QuestionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        last = lesson.questions.last()
        if last and not last.answer:
            job = latest_job(lesson.user_id, Kind.ANSWER, last.pk)
            if job and job.status in GenerationJob.ACTIVE:
                raise ValidationError({"detail": "Wait for the last answer first."})
            # It never got an answer, so the new one takes its place.
            last.delete()
        question: Question = body.save(user=lesson.user, lesson=lesson, video=chosen_video(lesson))
        try:
            job = asking.start(question)
        except CodedError:
            question.delete()
            raise
        return _accepted(job)


class LessonTestView(_LessonMixin):
    @extend_schema(request=None, responses={202: TestSummarySerializer})
    def post(self, request: Request, pk: int) -> Response:
        lesson = self.get_object()
        return _open_test(lesson.module.path, lesson, KnowledgeTest.Kind.LESSON)


class PathTestView(GenericAPIView[Path]):
    queryset = Path.objects.none()

    def get_queryset(self) -> QuerySet[Path]:
        return Path.objects.filter(user=self.request.user.pk, status__in=EDITABLE).select_related(
            "user", "goal"
        )

    @extend_schema(request=PathTestSerializer, responses={202: TestSummarySerializer})
    def post(self, request: Request, pk: int) -> Response:
        path = self.get_object()
        body = PathTestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        if not Lesson.objects.filter(module__path=path).exists():
            raise ValidationError({"detail": "Add a lesson to this path first."})
        return _open_test(path, None, KnowledgeTest.Kind(body.validated_data["kind"]))


def _open_test(path: Path, lesson: Lesson | None, kind: KnowledgeTest.Kind) -> Response:
    test = testing.open_test(path, lesson, kind)
    if not test.questions:
        try:
            testing.start(test)
        except CodedError:
            test.delete()
            raise
    return Response(TestSummarySerializer(test).data, status=status.HTTP_202_ACCEPTED)


class _TestMixin(GenericAPIView[KnowledgeTest]):
    queryset = KnowledgeTest.objects.none()

    def get_queryset(self) -> QuerySet[KnowledgeTest]:
        return KnowledgeTest.objects.filter(user=self.request.user.pk).select_related(
            "path__goal", "lesson__module__path__goal", "video"
        )


class TestListView(_TestMixin, ListAPIView[KnowledgeTest]):
    """Finished tests, newest first."""

    serializer_class = TestSummarySerializer

    def get_queryset(self) -> QuerySet[KnowledgeTest]:
        return super().get_queryset().filter(submitted_at__isnull=False).order_by("-submitted_at")


class TestView(_TestMixin, RetrieveAPIView[KnowledgeTest]):
    serializer_class = KnowledgeTestSerializer

    @extend_schema(responses=KnowledgeTestSerializer)
    def retrieve(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        fail_stale_jobs()
        # Read before the test, for the reason given in LessonStudyView.
        job = latest_job(request.user.pk or 0, Kind.TEST, kwargs["pk"])
        return _test_response(self.get_object(), job)


class TestAnswersView(_TestMixin):
    @extend_schema(request=AnswersSerializer, responses=KnowledgeTestSerializer)
    def post(self, request: Request, pk: int) -> Response:
        test = self.get_object()
        body = AnswersSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        testing.submit(test, body.validated_data["answers"])
        return _test_response(self.get_object(), None)


class TestNotesPdfView(_TestMixin):
    """The lesson's notes, with what this test showed to be weak highlighted."""

    @extend_schema(
        parameters=[OpenApiParameter("download", bool)],
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    def get(self, request: Request, pk: int) -> HttpResponse:
        test = self.get_object()
        found = testing.notes_of(test) if test.submitted_at else None
        if not test.lesson or not found:
            raise NotFound
        weak = {
            (note["heading"], note["text"])
            for point in testing.weak_points(test)
            for note in point["notes"]
        }
        content = handwriting.pdf(found, test.lesson.title, weak)
        return _pdf(request, content, test.lesson.title)


def _test_response(test: KnowledgeTest, job: GenerationJob | None) -> Response:
    before = None
    if test.kind == KnowledgeTest.Kind.FINAL and test.submitted_at:
        before = (
            KnowledgeTest.objects.filter(
                path=test.path_id, kind=KnowledgeTest.Kind.START, submitted_at__isnull=False
            )
            .order_by("submitted_at")
            .first()
        )
    return Response(
        {
            **KnowledgeTestSerializer(test).data,
            "result": testing.result(test) if test.submitted_at else None,
            "job": _job(job),
            "starting_test": TestSummarySerializer(before).data if before else None,
        }
    )


class NotesLibraryView(ListAPIView[Lesson]):
    """Lessons with a summary or the learner's own notes, last opened first."""

    serializer_class = NotesLibrarySerializer
    queryset = Lesson.objects.none()

    def get_queryset(self) -> QuerySet[Lesson]:
        chosen = LessonVideo.objects.filter(lesson=OuterRef("pk"), is_chosen=True)
        written = VideoNotes.objects.filter(
            video=OuterRef("chosen_video"), language=OuterRef("module__path__goal__language")
        )
        return (
            Lesson.objects.filter(user=self.request.user.pk, module__path__status__in=EDITABLE)
            .annotate(
                chosen_video=Subquery(chosen.values("video")[:1]),
                has_own=Exists(OwnNote.objects.filter(lesson=OuterRef("pk"))),
            )
            .annotate(summary=Subquery(written.values("summary")[:1]))
            .exclude(summary=None, has_own=False)
            .select_related("module__path")
            .prefetch_related("own_notes__video")
            .order_by("-progress__opened_at", "-pk")
        )
