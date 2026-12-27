from typing import ClassVar

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Deferrable, Q

from ai.models import GenerationJob

MIN_DAILY_MINUTES = 10
MAX_DAILY_MINUTES = 720
MAX_LESSON_MINUTES = 600


class Language(models.TextChoices):
    ENGLISH = "en", "English"
    HINDI = "hi", "Hindi"
    BENGALI = "bn", "Bengali"
    GUJARATI = "gu", "Gujarati"
    KANNADA = "kn", "Kannada"
    MALAYALAM = "ml", "Malayalam"
    MARATHI = "mr", "Marathi"
    PUNJABI = "pa", "Punjabi"
    TAMIL = "ta", "Tamil"
    TELUGU = "te", "Telugu"
    URDU = "ur", "Urdu"
    ARABIC = "ar", "Arabic"
    FRENCH = "fr", "French"
    GERMAN = "de", "German"
    PORTUGUESE = "pt", "Portuguese"
    SPANISH = "es", "Spanish"


class Style(models.TextChoices):
    PRACTICAL = "practical", "Mostly practice"
    BALANCED = "balanced", "A mix of both"
    THEORETICAL = "theoretical", "Mostly theory"


class StudyPreferences(models.Model):
    """Shared by a learner's defaults and by each goal's own copy."""

    daily_minutes = models.PositiveSmallIntegerField(
        default=45,
        validators=[MinValueValidator(MIN_DAILY_MINUTES), MaxValueValidator(MAX_DAILY_MINUTES)],
    )
    language = models.CharField(max_length=8, choices=Language, default=Language.ENGLISH)
    style = models.CharField(max_length=16, choices=Style, default=Style.BALANCED)

    class Meta:
        abstract = True


class LearnerDefaults(StudyPreferences):
    """Prefills the next goal. Updated each time a goal is created."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="learner_defaults"
    )

    def __str__(self) -> str:
        return f"Defaults of user {self.user_id}"


class Goal(StudyPreferences):
    class Level(models.TextChoices):
        NEW = "new", "New to it"
        BASIC = "basic", "Know the basics"
        INTERMEDIATE = "intermediate", "Use it with some confidence"
        ADVANCED = "advanced", "Experienced"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals"
    )
    statement = models.CharField(max_length=500)
    level = models.CharField(max_length=16, choices=Level)
    outcome = models.CharField(max_length=300, blank=True)
    target_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes: ClassVar[list[models.Index]] = [
            models.Index(fields=["user", "-created_at", "-id"], name="goal_user_recent")
        ]

    def __str__(self) -> str:
        return self.statement


class Path(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        ARCHIVED = "archived", "Archived"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="paths"
    )
    goal = models.ForeignKey(Goal, on_delete=models.CASCADE, related_name="paths")
    job = models.OneToOneField(GenerationJob, null=True, on_delete=models.SET_NULL)
    title = models.CharField(max_length=150)
    overview = models.TextField()
    prerequisites = models.JSONField(default=list)
    objectives = models.JSONField(default=list)
    status = models.CharField(max_length=16, choices=Status, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.UniqueConstraint(
                fields=["goal"], condition=Q(status="draft"), name="path_one_draft_per_goal"
            ),
            models.UniqueConstraint(
                fields=["goal"], condition=Q(status="active"), name="path_one_active_per_goal"
            ),
        ]

    def __str__(self) -> str:
        return self.title


class Module(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    path = models.ForeignKey(Path, on_delete=models.CASCADE, related_name="modules")
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=150)
    summary = models.TextField(blank=True)
    objectives = models.JSONField(default=list)
    requires = models.ManyToManyField("self", symmetrical=False, blank=True, related_name="+")

    class Meta:
        ordering: ClassVar[list[str]] = ["position"]
        constraints: ClassVar[list[models.BaseConstraint]] = [
            # Checked at commit, so that modules can swap places.
            models.UniqueConstraint(
                fields=["path", "position"],
                name="module_position_unique",
                deferrable=Deferrable.DEFERRED,
            )
        ]

    def __str__(self) -> str:
        return self.title


class Lesson(models.Model):
    class Kind(models.TextChoices):
        LESSON = "lesson", "Lesson"
        PRACTICE = "practice", "Practice"
        PROJECT = "project", "Project"
        ASSESSMENT = "assessment", "Assessment"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="lessons")
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=150)
    kind = models.CharField(max_length=16, choices=Kind, default=Kind.LESSON)
    description = models.TextField(blank=True)
    estimated_minutes = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(5), MaxValueValidator(MAX_LESSON_MINUTES)]
    )
    video_query = models.CharField(max_length=150, blank=True)

    class Meta:
        ordering: ClassVar[list[str]] = ["position"]
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.UniqueConstraint(
                fields=["module", "position"],
                name="lesson_position_unique",
                deferrable=Deferrable.DEFERRED,
            )
        ]

    def __str__(self) -> str:
        return self.title
