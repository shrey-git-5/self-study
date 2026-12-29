from celery import shared_task
from django.utils import timezone

from ai.jobs import run_job
from ai.provider import GeminiProvider


@shared_task
def find_videos(job_id: str) -> None:
    # Imported here because finding.py queues this task.
    from videos.finding import find

    refresh_details()
    run_job(job_id, lambda job: find(job, GeminiProvider()))


@shared_task
def refresh_details() -> None:
    from videos.finding import refresh_details
    from videos.youtube import SearchLimitReached, YouTubeUnavailable

    try:
        refresh_details(timezone.now())
    except (SearchLimitReached, YouTubeUnavailable):
        # Tried again with the next search.
        return
