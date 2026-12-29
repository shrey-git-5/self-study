from typing import ClassVar

from django.conf import settings
from django.db import models
from django.db.models import Q

from learning.languages import in_script
from learning.models import Language, Lesson, Path
from videos.models import Video


class VideoNotes(models.Model):
    """A summary and notes that the AI wrote from what a public video says and shows.

    Shared by all learners, because nothing about a learner goes into them.
    """

    video = models.ForeignKey(Video, on_delete=models.CASCADE, related_name="notes")
    language = models.CharField(max_length=8, choices=Language)
    model = models.CharField(max_length=100)
    summary = models.TextField()
    # The video retold from start to finish. Empty in notes written before this existed.
    summary_parts = models.JSONField(default=list)
    # Lists checked by `study.notes` before they are saved. Times are seconds into the video.
    key_points = models.JSONField()
    terms = models.JSONField(default=list)
    sections = models.JSONField()
    unclear = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "video notes"
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.UniqueConstraint(fields=["video", "language"], name="video_notes_unique")
        ]

    def __str__(self) -> str:
        return f"Notes of {self.video}"

    @property
    def outdated(self) -> bool:
        """Written before the summary retold the video, or not in the language it should be."""
        return not (self.summary_parts and in_script(self.summary, self.language))


class OwnNote(models.Model):
    """A note the learner wrote, at a moment of the video if there is one."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="own_notes"
    )
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="own_notes")
    video = models.ForeignKey(Video, null=True, on_delete=models.SET_NULL, related_name="+")
    at_seconds = models.PositiveIntegerField(null=True, blank=True)
    text = models.CharField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering: ClassVar[list[str]] = ["created_at", "id"]

    def __str__(self) -> str:
        return self.text[:50]


class Question(models.Model):
    """One question to the lesson's helper, and its answer."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="questions"
    )
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="questions")
    # The video the answer could use. Its times belong to this video.
    video = models.ForeignKey(Video, null=True, on_delete=models.SET_NULL, related_name="+")
    text = models.CharField(max_length=1000)
    answer = models.TextField(blank=True)
    from_video = models.BooleanField(default=False)
    times = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering: ClassVar[list[str]] = ["created_at", "id"]

    def __str__(self) -> str:
        return self.text[:50]


class KnowledgeTest(models.Model):
    class Kind(models.TextChoices):
        LESSON = "lesson", "Lesson test"
        START = "start", "Starting test"
        FINAL = "final", "Final test"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tests"
    )
    path = models.ForeignKey(Path, on_delete=models.CASCADE, related_name="tests")
    lesson = models.ForeignKey(Lesson, null=True, on_delete=models.CASCADE, related_name="tests")
    kind = models.CharField(max_length=16, choices=Kind)
    # The video whose notes the questions came from, if there were notes.
    video = models.ForeignKey(Video, null=True, on_delete=models.SET_NULL, related_name="+")
    # Checked by `study.testing` before they are saved. They hold the correct answers, which are
    # only sent after the test is submitted.
    questions = models.JSONField(default=list)
    # One option index for each question, or null for "I don't know yet".
    answers = models.JSONField(default=list)
    correct_count = models.PositiveSmallIntegerField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.CheckConstraint(
                condition=Q(kind="lesson", lesson__isnull=False)
                | (~Q(kind="lesson") & Q(lesson__isnull=True)),
                name="test_lesson_matches_kind",
            )
        ]
        indexes: ClassVar[list[models.Index]] = [
            models.Index(fields=["user", "-submitted_at"], name="test_user_recent")
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} for path {self.path_id}"
