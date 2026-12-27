from celery import shared_task

from ai.jobs import run_job
from ai.provider import GeminiProvider


@shared_task
def generate_path(job_id: str) -> None:
    # Imported here because paths.py queues this task.
    from learning.paths import generate_draft

    run_job(job_id, lambda job: generate_draft(job, GeminiProvider()))
