"""Starting, running and finishing AI jobs within their limits."""

import logging
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import replace
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal
from typing import Any

from celery import Task
from django.conf import settings
from django.db import transaction
from django.db.models import F, Sum
from django.utils import timezone
from kombu.exceptions import OperationalError
from pydantic import BaseModel, ValidationError

from accounts.models import User
from ai.exceptions import (
    AINotConfigured,
    DailyGenerationLimitReached,
    QueueUnavailable,
    SpendingLimitReached,
)
from ai.models import AIUsage, DailySpend, GenerationJob
from ai.provider import AIProvider, GenerationRequest, ProviderRejected, ProviderUnavailable, Reply

logger = logging.getLogger(__name__)

Status = GenerationJob.Status
Error = GenerationJob.Error

STALE_AFTER = timedelta(minutes=15)
# The first answer, and one more if it is invalid.
MAX_CALLS = 2
MILLION = Decimal(1_000_000)
# These cost nothing, so they do not use up a learner's daily allowance.
FREE_FAILURES = (
    Error.UNAVAILABLE,
    Error.REJECTED,
    Error.QUEUE_UNAVAILABLE,
    Error.YOUTUBE_UNAVAILABLE,
    Error.YOUTUBE_LIMIT,
)


class GenerationFailed(Exception):
    def __init__(self, code: Error) -> None:
        super().__init__(code)
        self.code = code


class InvalidOutput(Exception):
    """An answer that fits the schema but breaks a rule. The message goes back to the model."""


def cost_usd(input_tokens: int, output_tokens: int) -> Decimal:
    return (
        input_tokens * settings.AI_INPUT_USD_PER_MILLION
        + output_tokens * settings.AI_OUTPUT_USD_PER_MILLION
    ) / MILLION


def highest_cost_usd(request: GenerationRequest) -> Decimal:
    # Never more than one token for each UTF-8 byte.
    size = len((request.instructions + request.content).encode())
    if request.video:
        size += request.video.highest_tokens
    return MAX_CALLS * cost_usd(size, request.max_output_tokens)


def latest_job(user_id: int, kind: GenerationJob.Kind, target_id: int) -> GenerationJob | None:
    jobs = GenerationJob.objects.filter(user=user_id, kind=kind, target_id=target_id)
    return jobs.order_by("-created_at").first()


def jobs_today(user: User) -> int:
    midnight = datetime.combine(timezone.now().astimezone(UTC), time.min, UTC)
    return (
        GenerationJob.objects.filter(user=user, created_at__gte=midnight)
        .exclude(status=Status.FAILED, error_code__in=FREE_FAILURES)
        .count()
    )


def start_job(
    *,
    user: User,
    kind: GenerationJob.Kind,
    target_id: int,
    reserve: Decimal,
    task: Task[Any, Any],
    parameters: dict[str, Any] | None = None,
) -> GenerationJob:
    """Queue a job, or return the one already in progress for the same target.

    `reserve` is the most it could cost, in US dollars.
    """
    if not settings.GEMINI_API_KEY:
        raise AINotConfigured
    fail_stale_jobs()

    with transaction.atomic():
        # Serialises one learner's requests, so the count below cannot be raced.
        User.objects.select_for_update().get(pk=user.pk)
        existing = GenerationJob.objects.filter(
            user=user, kind=kind, target_id=target_id, status__in=GenerationJob.ACTIVE
        ).first()
        if existing:
            return existing
        if jobs_today(user) >= settings.AI_DAILY_GENERATIONS_PER_USER:
            raise DailyGenerationLimitReached

        today = timezone.now().astimezone(UTC).date()
        DailySpend.objects.get_or_create(day=today)
        spend = DailySpend.objects.select_for_update().get(day=today)
        if spend.spent_usd + spend.reserved_usd + reserve > settings.AI_DAILY_SPEND_LIMIT_USD:
            raise SpendingLimitReached
        spend.reserved_usd += reserve
        spend.save(update_fields=["reserved_usd"])
        job = GenerationJob.objects.create(
            user=user,
            kind=kind,
            target_id=target_id,
            parameters=parameters or {},
            spend=spend,
            reserved_usd=reserve,
        )

    try:
        task.delay(str(job.pk))
    except OperationalError as error:
        fail_job(job, Error.QUEUE_UNAVAILABLE)
        raise QueueUnavailable from error
    return job


def run_job(job_id: str, work: Callable[[GenerationJob], None]) -> None:
    """Run `work` once for a queued job. It must finish inside `completing(job)`."""
    if not GenerationJob.objects.filter(pk=job_id, status=Status.QUEUED).update(
        status=Status.RUNNING
    ):
        return
    job = GenerationJob.objects.select_related("user").get(pk=job_id)
    try:
        work(job)
    except GenerationFailed as failure:
        fail_job(job, failure.code)
    except Exception:
        fail_job(job, Error.INTERNAL)
        raise


@contextmanager
def completing(job: GenerationJob) -> Iterator[None]:
    """Save results and the job's success together.

    If the job was stopped as stale in the meantime, the results are discarded.
    """
    with transaction.atomic():
        current = GenerationJob.objects.select_for_update().get(pk=job.pk)
        if current.status != Status.RUNNING:
            raise GenerationFailed(Error.TIMED_OUT)
        yield
        _close(current, Status.SUCCEEDED)


def fail_job(job: GenerationJob, code: Error) -> None:
    with transaction.atomic():
        current = GenerationJob.objects.select_for_update().get(pk=job.pk)
        if current.status in GenerationJob.ACTIVE:
            _close(current, Status.FAILED, code)


def fail_stale_jobs() -> None:
    """Close jobs whose worker died or never ran, so that they can be started again."""
    cutoff = timezone.now() - STALE_AFTER
    for job in GenerationJob.objects.filter(status__in=GenerationJob.ACTIVE, created_at__lt=cutoff):
        fail_job(job, Error.TIMED_OUT)


def _close(job: GenerationJob, status: Status, code: Error | str = "") -> None:
    """Replace the reserved cost with the actual one. The caller holds the job's lock."""
    job.status = status
    job.error_code = code
    job.finished_at = timezone.now()
    job.save(update_fields=["status", "error_code", "finished_at"])
    actual = job.usage.aggregate(total=Sum("cost_usd"))["total"] or Decimal(0)
    DailySpend.objects.filter(pk=job.spend_id).update(
        reserved_usd=F("reserved_usd") - job.reserved_usd, spent_usd=F("spent_usd") + actual
    )


def generate[T: BaseModel](
    job: GenerationJob,
    provider: AIProvider,
    request: GenerationRequest,
    schema: type[T],
    check: Callable[[T], None],
) -> T:
    """Get an answer that fits the schema and passes `check`, asking again at most once."""
    content = request.content
    for _ in range(MAX_CALLS):
        try:
            reply = provider.generate(replace(request, content=content), schema)
        except ProviderUnavailable as error:
            logger.warning("AI service unavailable for job %s: %s", job.pk, error)
            raise GenerationFailed(Error.UNAVAILABLE) from error
        except ProviderRejected as error:
            logger.error("AI service rejected job %s: %s", job.pk, error)
            raise GenerationFailed(Error.REJECTED) from error
        _record_usage(job, reply)
        try:
            value = schema.model_validate_json(reply.text)
            check(value)
            return value
        except (ValidationError, InvalidOutput) as error:
            problems = _describe(error)
            logger.warning("Invalid AI answer for job %s: %s", job.pk, problems)
            content = (
                f"{request.content}\n\nYour last answer was rejected. Correct this:\n{problems}"
            )
    raise GenerationFailed(Error.INVALID_OUTPUT)


def _record_usage(job: GenerationJob, reply: Reply) -> None:
    AIUsage.objects.create(
        user=job.user,
        job=job,
        model=reply.model,
        input_tokens=reply.input_tokens,
        output_tokens=reply.output_tokens,
        cost_usd=cost_usd(reply.input_tokens, reply.output_tokens),
    )


def _describe(error: ValidationError | InvalidOutput) -> str:
    """Where and why, without the answer's own text, which does not belong in logs."""
    if isinstance(error, InvalidOutput):
        return str(error)
    return "\n".join(
        f"{'.'.join(map(str, item['loc'])) or 'answer'}: {item['msg']}"
        for item in error.errors(include_input=False, include_url=False)[:10]
    )
