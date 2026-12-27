from datetime import timedelta
from typing import Any, ClassVar

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from ai.models import GenerationJob
from ai.serializers import GenerationJobSerializer
from learning.models import Goal, LearnerDefaults, Lesson, Module, Path
from learning.paths import broken_dependencies, latest_jobs


class LearnerDefaultsSerializer(serializers.ModelSerializer[LearnerDefaults]):
    class Meta:
        model = LearnerDefaults
        fields: ClassVar[list[str]] = ["daily_minutes", "language", "style"]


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
            "level",
            "outcome",
            "daily_minutes",
            "language",
            "style",
            "target_date",
            "created_at",
            "paths",
            "latest_job",
        ]
        extra_kwargs: ClassVar[dict[str, dict[str, Any]]] = {"statement": {"min_length": 3}}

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
        return goal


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
