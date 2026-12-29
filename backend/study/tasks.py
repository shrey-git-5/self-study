from celery import shared_task

from ai.jobs import run_job
from ai.provider import GeminiProvider

# The modules that do the work queue these tasks, so they are imported inside them.


@shared_task
def write_notes(job_id: str) -> None:
    from study.notes import write

    run_job(job_id, lambda job: write(job, GeminiProvider()))


@shared_task
def answer_question(job_id: str) -> None:
    from study.asking import answer

    run_job(job_id, lambda job: answer(job, GeminiProvider()))


@shared_task
def write_test(job_id: str) -> None:
    from study.testing import write

    run_job(job_id, lambda job: write(job, GeminiProvider()))
