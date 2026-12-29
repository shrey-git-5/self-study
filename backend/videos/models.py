from datetime import timedelta
from typing import ClassVar

from django.db import models
from django.db.models import Q

from learning.models import Lesson

# YouTube's rules ask for stored details to be refreshed or deleted after 30 days.
REFRESH_AFTER = timedelta(days=25)


class Video(models.Model):
    """Public details of a YouTube video, shared by all learners. The video stays on YouTube."""

    youtube_id = models.CharField(max_length=20, unique=True)
    title = models.CharField(max_length=200)
    channel = models.CharField(max_length=200)
    description = models.CharField(max_length=500, blank=True)
    published_on = models.DateField()
    seconds = models.PositiveIntegerField()
    # As YouTube reports it. Many videos do not say.
    language = models.CharField(max_length=20, blank=True)
    # YouTube's own numbers. A channel can hide its subscribers.
    view_count = models.PositiveBigIntegerField(null=True)
    subscriber_count = models.PositiveBigIntegerField(null=True)
    fetched_at = models.DateTimeField(db_index=True)

    def __str__(self) -> str:
        return self.title

    @property
    def url(self) -> str:
        return f"https://www.youtube.com/watch?v={self.youtube_id}"


class LessonVideo(models.Model):
    """A video suggested for a lesson, or added by the learner, in the order to show."""

    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="videos")
    video = models.ForeignKey(Video, on_delete=models.CASCADE, related_name="+")
    position = models.PositiveSmallIntegerField()
    # Why it fits the lesson. Empty when the learner added it, or no reason could be written.
    why = models.CharField(max_length=300, blank=True)
    is_chosen = models.BooleanField(default=False)

    class Meta:
        ordering: ClassVar[list[str]] = ["position"]
        constraints: ClassVar[list[models.BaseConstraint]] = [
            models.UniqueConstraint(fields=["lesson", "video"], name="lesson_video_unique"),
            models.UniqueConstraint(
                fields=["lesson"], condition=Q(is_chosen=True), name="lesson_video_one_chosen"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.video} for lesson {self.lesson_id}"


class SearchQuota(models.Model):
    """Searches used on one day in YouTube's own time zone. The daily number is small and shared."""

    day = models.DateField(unique=True)
    used = models.PositiveIntegerField(default=0)

    def __str__(self) -> str:
        return f"{self.day}: {self.used}"
