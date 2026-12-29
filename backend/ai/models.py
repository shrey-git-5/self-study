import uuid
from typing import ClassVar

from django.conf import settings
from django.db import models
from django.db.models import Q


class DailySpend(models.Model):
    """The installation's estimated AI cost for one UTC day.

    `reserved_usd` holds the most that unfinished jobs could cost. Rows are locked while
    reserving, so parallel requests cannot together exceed the limit.
    """

    day = models.DateField(unique=True)
    reserved_usd = models.DecimalField(max_digits=12, decimal_places=6, default=0)
    spent_usd = models.DecimalField(max_digits=12, decimal_places=6, default=0)

    def __str__(self) -> str:
        return f"{self.day}"


class GenerationJob(models.Model):
    class Kind(models.TextChoices):
        LEARNING_PATH = "learning_path", "Learning path"
        LESSON_VIDEOS = "lesson_videos", "Videos for a lesson"
        VIDEO_NOTES = "video_notes", "Summary and notes of a video"
        ANSWER = "answer", "Answer to a question"
        TEST = "test", "Test"

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    class Error(models.TextChoices):
        UNAVAILABLE = "unavailable", "The AI service did not respond. Try again in a few minutes."
        REJECTED = "rejected", "The AI service refused the request. Check the API key and model."
        INVALID_OUTPUT = "invalid_output", "The AI service returned an unusable answer. Try again."
        UNSUITABLE = (
            "unsuitable",
            "This could not be turned into a learning path. Describe a subject or skill to learn.",
        )
        VIDEO_UNREADABLE = (
            "video_unreadable",
            "This video could not be read. Choose another one for the summary and notes.",
        )
        YOUTUBE_UNAVAILABLE = (
            "youtube_unavailable",
            "YouTube did not respond. Try again in a few minutes.",
        )
        YOUTUBE_LIMIT = (
            "youtube_limit",
            "Today's YouTube searches are used up. Paste a video link, or try again tomorrow.",
        )
        QUEUE_UNAVAILABLE = "queue_unavailable", "Background work is not available right now."
        TIMED_OUT = "timed_out", "This took too long and was stopped. Try again."
        INTERNAL = "internal", "Something went wrong on the server. Try again."

    ACTIVE: ClassVar[tuple[Status, ...]] = (Status.QUEUED, Status.RUNNING)

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="generation_jobs"
    )
    kind = models.CharField(max_length=32, choices=Kind)
    # The object the result belongs to. Its type depends on the kind.
    target_id = models.BigIntegerField()
    parameters = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=16, choices=Status, default=Status.QUEUED)
    error_code = models.CharField(max_length=32, choices=Error, blank=True)
    spend = models.ForeignKey(DailySpend, on_delete=models.PROTECT, related_name="jobs")
    reserved_usd = models.DecimalField(max_digits=12, decimal_places=6)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.UniqueConstraint(
                fields=["user", "kind", "target_id"],
                condition=Q(status__in=["queued", "running"]),
                name="ai_job_one_active_per_target",
            )
        ]
        indexes: ClassVar[list[models.Index]] = [
            models.Index(fields=["status", "created_at"], name="ai_job_status_created"),
            models.Index(
                fields=["user", "kind", "target_id", "-created_at"], name="ai_job_latest_for_target"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.kind} {self.status}"


class AIUsage(models.Model):
    """One row for each answered call to the AI service. Append-only."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="ai_usage"
    )
    job = models.ForeignKey(
        GenerationJob, null=True, on_delete=models.SET_NULL, related_name="usage"
    )
    model = models.CharField(max_length=100)
    input_tokens = models.PositiveIntegerField()
    output_tokens = models.PositiveIntegerField()
    cost_usd = models.DecimalField(max_digits=12, decimal_places=6)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "AI usage"
        verbose_name_plural = "AI usage"

    def __str__(self) -> str:
        return f"{self.model}, {self.input_tokens} in, {self.output_tokens} out"
