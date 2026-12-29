from typing import ClassVar

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Deferrable, Q

from ai.models import GenerationJob

MIN_DAILY_MINUTES = 10
MAX_DAILY_MINUTES = 720
MAX_LESSON_MINUTES = 600
ONBOARDING_STEPS = 5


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

    # Null means flexible: no fixed time, so no finish date either.
    daily_minutes = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        default=30,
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


class Purpose(models.TextChoices):
    """Also decides how much is planned. See `SIZES` in plans.py."""

    TODAY = "today", "Learn one thing today"
    WORK = "work", "Get better at my work"
    SUBJECT = "subject", "Learn a subject properly"
    EXAM = "exam", "Prepare for an exam"
    EXPLORE = "explore", "Just explore"


class Area(models.TextChoices):
    """Categories to browse by. They never limit what can be learned."""

    TECHNOLOGY = "technology", "Technology and AI"
    DATA = "data", "Data and analytics"
    MONEY = "money", "Money and markets"
    BUSINESS = "business", "Business and work skills"
    DESIGN = "design", "Design and creative"
    COOKING = "cooking", "Cooking and home"
    LANGUAGES = "languages", "Languages"
    ACADEMIC = "academic", "Academic subjects"
    HEALTH = "health", "Health and fitness"
    HOBBIES = "hobbies", "Hobbies and everyday life"
    OTHER = "other", "Something else"


class LearnerProfile(models.Model):
    """What a learner says about themselves, and how far the first-time questions have got."""

    class Stage(models.TextChoices):
        STUDENT = "student", "College student"
        PROFESSIONAL = "professional", "Working professional"
        BUSINESS = "business", "Business owner or freelancer"
        JOB_SEEKER = "job_seeker", "Looking for work"
        HOMEMAKER = "homemaker", "Homemaker"
        RETIRED = "retired", "Retired"
        INDEPENDENT = "independent", "Learning for myself"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        SKIPPED = "skipped", "Skipped"
        FINISHED = "finished", "Finished"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="learner_profile"
    )
    stage = models.CharField(max_length=16, choices=Stage, blank=True)
    # A course, a role, or the learner's own words when the stage is Other.
    background = models.CharField(max_length=150, blank=True)
    # Answers about the first goal, kept until it is created.
    purpose = models.CharField(max_length=16, choices=Purpose, blank=True)
    area = models.CharField(max_length=16, choices=Area, blank=True)
    topic = models.CharField(max_length=200, blank=True)
    step = models.PositiveSmallIntegerField(
        default=1, validators=[MinValueValidator(1), MaxValueValidator(ONBOARDING_STEPS)]
    )
    status = models.CharField(max_length=16, choices=Status, default=Status.OPEN)

    def __str__(self) -> str:
        return f"Profile of user {self.user_id}"


class Goal(StudyPreferences):
    class Level(models.TextChoices):
        NEW = "new", "New to it"
        SOME = "some", "Some knowledge"
        CONFIDENT = "confident", "Confident, need practice"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals"
    )
    statement = models.CharField(max_length=500)
    level = models.CharField(max_length=16, choices=Level)
    area = models.CharField(max_length=16, choices=Area, default=Area.OTHER)
    purpose = models.CharField(max_length=16, choices=Purpose, default=Purpose.SUBJECT)
    # The exam, result or situation the learner has in mind, in their own words.
    details = models.CharField(max_length=1000, blank=True)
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
    class Level(models.TextChoices):
        BASIC = "basic", "Basic"
        MEDIUM = "medium", "Medium"
        ADVANCED = "advanced", "Advanced"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    path = models.ForeignKey(Path, on_delete=models.CASCADE, related_name="modules")
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=150)
    level = models.CharField(max_length=16, choices=Level, default=Level.BASIC)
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


class LessonProgress(models.Model):
    """What really happened with a lesson. There is no row until it is opened."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    lesson = models.OneToOneField(Lesson, on_delete=models.CASCADE, related_name="progress")
    opened_at = models.DateTimeField()
    # Where the chosen video was left.
    position_seconds = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name_plural = "lesson progress"

    def __str__(self) -> str:
        return f"Progress in lesson {self.lesson_id}"
