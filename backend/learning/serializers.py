from datetime import timedelta
from typing import Any, ClassVar

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from ai.models import GenerationJob
from ai.serializers import GenerationJobSerializer
from learning.models import (
    MAX_SAVED_TOPICS,
    Goal,
    LearnerDefaults,
    LearnerProfile,
    Lesson,
    Module,
    Path,
    Purpose,
)
from learning.onboarding import finish_onboarding
from learning.paths import broken_dependencies, latest_jobs


class LearnerDefaultsSerializer(serializers.ModelSerializer[LearnerDefaults]):
    class Meta:
        model = LearnerDefaults
        fields: ClassVar[list[str]] = ["daily_minutes", "language", "style"]


class TopicSerializer(serializers.Serializer[dict[str, str]]):
    name = serializers.CharField(max_length=200)
    area = serializers.ChoiceField(choices=Goal.Area.choices, default=Goal.Area.OTHER)


class LearnerProfileSerializer(serializers.ModelSerializer[LearnerProfile]):
    topics = TopicSerializer(many=True, required=False)

    class Meta:
        model = LearnerProfile
        fields: ClassVar[list[str]] = [
            "stage",
            "background",
            "topics",
            "purpose",
            "details",
            "step",
            "status",
        ]

    def validate_topics(self, topics: list[dict[str, str]]) -> list[dict[str, str]]:
        if len(topics) > MAX_SAVED_TOPICS:
            raise serializers.ValidationError(f"Choose at most {MAX_SAVED_TOPICS} topics.")
        if len({topic["name"].casefold() for topic in topics}) != len(topics):
            raise serializers.ValidationError("Each topic can be added once.")
        return topics

    def validate_status(self, value: str) -> str:
        """Creating a goal finishes the questions. The learner can only skip them."""
        current = self.instance.status if self.instance else LearnerProfile.Status.OPEN
        if value not in (current, LearnerProfile.Status.SKIPPED) or (
            current == LearnerProfile.Status.FINISHED and value != current
        ):
            raise serializers.ValidationError("The questions can only be skipped.")
        return value

    def update(self, instance: LearnerProfile, validated_data: dict[str, Any]) -> LearnerProfile:
        # The parent refuses nested lists, which here are a JSON column and not other rows.
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        return instance


class ModuleSummarySerializer(serializers.ModelSerializer[Module]):
    minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Module
        fields: ClassVar[list[str]] = ["id", "title", "minutes"]


class PathSummarySerializer(serializers.ModelSerializer[Path]):
    modules = ModuleSummarySerializer(source="sized_modules", many=True, read_only=True)
    total_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Path
        fields: ClassVar[list[str]] = ["id", "title", "status", "modules", "total_minutes"]


class GoalSerializer(serializers.ModelSerializer[Goal]):
    paths = PathSummarySerializer(source="current_paths", many=True, read_only=True)
    latest_job = serializers.SerializerMethodField()

    class Meta:
        model = Goal
        fields: ClassVar[list[str]] = [
            "id",
            "statement",
            "area",
            "level",
            "purpose",
            "details",
            "daily_minutes",
            "language",
            "style",
            "target_date",
            "created_at",
            "paths",
            "latest_job",
        ]

    def get_latest_job(self, goal: Goal) -> dict[str, Any] | None:
        """Lists pass every goal's job in the context, to avoid a query for each."""
        jobs: dict[int, GenerationJob] | None = self.context.get("jobs")
        job = latest_jobs([goal]).get(goal.pk) if jobs is None else jobs.get(goal.pk)
        return GenerationJobSerializer(job).data if job else None

    def validate_target_date(self, value: Any) -> Any:
        # A day's grace, because the learner's date can be behind UTC.
        if value and value < timezone.now().date() - timedelta(days=1):
            raise serializers.ValidationError("Choose a date in the future.")
        return value

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if attrs.get("purpose") == Purpose.OTHER and not attrs.get("details"):
            raise serializers.ValidationError({"details": "Say what you would like to achieve."})
        return attrs

    @transaction.atomic
    def create(self, validated_data: dict[str, Any]) -> Goal:
        goal = super().create(validated_data)
        LearnerDefaults.objects.update_or_create(
            user=goal.user,
            defaults={
                "daily_minutes": goal.daily_minutes,
                "language": goal.language,
                "style": goal.style,
            },
        )
        finish_onboarding(goal)
        return goal


class GoalPaceSerializer(serializers.ModelSerializer[Goal]):
    """The part of a goal that can change without planning the path again."""

    class Meta:
        model = Goal
        fields: ClassVar[list[str]] = ["daily_minutes"]
        extra_kwargs: ClassVar[dict[str, dict[str, Any]]] = {"daily_minutes": {"required": True}}


class ChangeRequestSerializer(serializers.Serializer[dict[str, str]]):
    change_request = serializers.CharField(max_length=300, allow_blank=True, default="")


class LessonSerializer(serializers.ModelSerializer[Lesson]):
    class Meta:
        model = Lesson
        fields: ClassVar[list[str]] = [
            "id",
            "position",
            "title",
            "kind",
            "description",
            "estimated_minutes",
        ]
        read_only_fields: ClassVar[list[str]] = ["position"]


class ModuleSerializer(serializers.ModelSerializer[Module]):
    lessons = LessonSerializer(many=True, read_only=True)

    class Meta:
        model = Module
        fields: ClassVar[list[str]] = [
            "id",
            "position",
            "title",
            "summary",
            "objectives",
            "requires",
            "lessons",
        ]
        read_only_fields: ClassVar[list[str]] = ["position", "objectives", "requires"]


class BrokenDependencySerializer(serializers.Serializer[dict[str, int]]):
    module = serializers.IntegerField()
    requires = serializers.IntegerField()


class PathSerializer(serializers.ModelSerializer[Path]):
    goal = GoalSerializer(read_only=True)
    modules = ModuleSerializer(many=True, read_only=True)
    broken_dependencies = serializers.SerializerMethodField()

    class Meta:
        model = Path
        fields: ClassVar[list[str]] = [
            "id",
            "goal",
            "title",
            "overview",
            "prerequisites",
            "objectives",
            "status",
            "modules",
            "broken_dependencies",
        ]
        read_only_fields: ClassVar[list[str]] = ["prerequisites", "objectives", "status"]

    def get_broken_dependencies(self, path: Path) -> list[dict[str, int]]:
        return [
            {"module": module, "requires": required}
            for module, required in broken_dependencies(path)
        ]


class ModuleOrderSerializer(serializers.Serializer[dict[str, Any]]):
    id = serializers.IntegerField()
    lessons = serializers.ListField(child=serializers.IntegerField(), max_length=1200)


class OrderSerializer(serializers.Serializer[dict[str, Any]]):
    modules = ModuleOrderSerializer(many=True)


class StudySessionSerializer(serializers.Serializer[Any]):
    lesson_id = serializers.IntegerField()
    minutes = serializers.IntegerField()


class StudyDaySerializer(serializers.Serializer[Any]):
    date = serializers.DateField()
    sessions = StudySessionSerializer(many=True)


class ScheduleSerializer(serializers.Serializer[Any]):
    days = StudyDaySerializer(many=True)
    total_minutes = serializers.IntegerField()
    finishes_on = serializers.DateField(allow_null=True)
    target_date = serializers.DateField(allow_null=True)
    minutes_needed = serializers.IntegerField(allow_null=True)


class ScheduleQuerySerializer(serializers.Serializer[Any]):
    start = serializers.DateField(help_text="The learner's own date today.")

    def validate_start(self, value: Any) -> Any:
        if abs((value - timezone.now().date()).days) > 366:
            raise serializers.ValidationError("Choose a date within a year of today.")
        return value
