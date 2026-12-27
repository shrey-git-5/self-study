"""Changes to learning paths that involve more than one row."""

from collections.abc import Sequence
from datetime import UTC
from typing import Any

from django.db import transaction
from django.db.models import F, Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from ai.jobs import GenerationFailed, completing, generate, highest_cost_usd, start_job
from ai.models import GenerationJob
from ai.provider import AIProvider, GenerationRequest
from learning import tasks
from learning.models import Goal, Lesson, Module, Path
from learning.plans import SIZES, PathPlan, PlanReply, check_plan, path_request

MAX_MODULES = 30
MAX_LESSONS_PER_MODULE = 40


def request_for(goal: Goal, change_request: str) -> GenerationRequest:
    available = None
    if goal.target_date and goal.daily_minutes:
        days = (goal.target_date - timezone.now().astimezone(UTC).date()).days + 1
        available = max(days, 1) * goal.daily_minutes
    return path_request(goal, change_request, available)


def start_generation(goal: Goal, change_request: str) -> GenerationJob:
    return start_job(
        user=goal.user,
        kind=GenerationJob.Kind.LEARNING_PATH,
        target_id=goal.pk,
        reserve=highest_cost_usd(request_for(goal, change_request)),
        task=tasks.generate_path,
        parameters={"change_request": change_request},
    )


def latest_jobs(goals: Sequence[Goal]) -> dict[int, GenerationJob]:
    """Each goal's most recent path generation."""
    jobs = (
        GenerationJob.objects.filter(
            user__in={goal.user_id for goal in goals},
            kind=GenerationJob.Kind.LEARNING_PATH,
            target_id__in=[goal.pk for goal in goals],
        )
        .order_by("target_id", "-created_at")
        .distinct("target_id")
    )
    return {job.target_id: job for job in jobs}


def generate_draft(job: GenerationJob, provider: AIProvider) -> None:
    goal = Goal.objects.get(pk=job.target_id, user=job.user)
    request = request_for(goal, job.parameters["change_request"])
    size = SIZES[goal.purpose]
    new_to_it = goal.level == Goal.Level.NEW
    reply = generate(
        job,
        provider,
        request,
        PlanReply,
        lambda plan: check_plan(plan, size, new_to_it=new_to_it),
    )
    if reply.path is None:
        raise GenerationFailed(GenerationJob.Error.UNSUITABLE)
    with completing(job):
        _save_draft(goal, job, reply.path)


def _save_draft(goal: Goal, job: GenerationJob, plan: PathPlan) -> None:
    Path.objects.filter(goal=goal, status=Path.Status.DRAFT).delete()
    # The first path is ready to study at once. A later version waits until it is accepted.
    has_active = Path.objects.filter(goal=goal, status=Path.Status.ACTIVE).exists()
    path = Path.objects.create(
        user=goal.user,
        goal=goal,
        job=job,
        title=plan.title,
        overview=plan.overview,
        prerequisites=plan.prerequisites,
        objectives=plan.objectives,
        status=Path.Status.DRAFT if has_active else Path.Status.ACTIVE,
    )
    modules = Module.objects.bulk_create(
        Module(
            user=goal.user,
            path=path,
            position=position,
            title=module.title,
            level=module.level,
            summary=module.summary,
            objectives=module.objectives,
        )
        for position, module in enumerate(plan.modules, start=1)
    )
    Module.requires.through.objects.bulk_create(
        Module.requires.through(from_module=saved, to_module=modules[required - 1])
        for saved, module in zip(modules, plan.modules, strict=True)
        for required in set(module.requires)
    )
    Lesson.objects.bulk_create(
        Lesson(
            user=goal.user,
            module=saved,
            position=position,
            title=lesson.title,
            kind=lesson.kind,
            description=lesson.description,
            estimated_minutes=lesson.estimated_minutes,
            video_query=lesson.video_query,
        )
        for saved, module in zip(modules, plan.modules, strict=True)
        for position, lesson in enumerate(module.lessons, start=1)
    )


@transaction.atomic
def accept(path: Path) -> None:
    """Make a draft the goal's active path, archiving the one it replaces."""
    Goal.objects.select_for_update().get(pk=path.goal_id)
    Path.objects.filter(goal=path.goal_id, status=Path.Status.ACTIVE).update(
        status=Path.Status.ARCHIVED
    )
    path.status = Path.Status.ACTIVE
    path.save(update_fields=["status"])


@transaction.atomic
def add_module(path: Path, **fields: Any) -> Module:
    Path.objects.select_for_update().get(pk=path.pk)
    if path.modules.count() >= MAX_MODULES:
        raise ValidationError({"detail": f"A path can have at most {MAX_MODULES} modules."})
    last = path.modules.aggregate(last=Max("position"))["last"] or 0
    return Module.objects.create(user=path.user, path=path, position=last + 1, **fields)


@transaction.atomic
def add_lesson(module: Module, **fields: Any) -> Lesson:
    Path.objects.select_for_update().get(pk=module.path_id)
    if module.lessons.count() >= MAX_LESSONS_PER_MODULE:
        raise ValidationError(
            {"detail": f"A module can have at most {MAX_LESSONS_PER_MODULE} lessons."}
        )
    last = module.lessons.aggregate(last=Max("position"))["last"] or 0
    return Lesson.objects.create(user=module.user, module=module, position=last + 1, **fields)


@transaction.atomic
def reorder(path: Path, order: list[dict[str, Any]]) -> None:
    """Apply a complete new order of modules and lessons. Lessons may change module."""
    Path.objects.select_for_update().get(pk=path.pk)
    module_ids = [entry["id"] for entry in order]
    lesson_ids = [lesson_id for entry in order for lesson_id in entry["lessons"]]
    if sorted(module_ids) != sorted(path.modules.values_list("pk", flat=True)) or sorted(
        lesson_ids
    ) != sorted(Lesson.objects.filter(module__path=path).values_list("pk", flat=True)):
        raise ValidationError(
            {"detail": "The path changed in the meantime. Reload it and try again."},
            code="stale_order",
        )
    if any(len(entry["lessons"]) > MAX_LESSONS_PER_MODULE for entry in order):
        raise ValidationError(
            {"detail": f"A module can have at most {MAX_LESSONS_PER_MODULE} lessons."}
        )
    Module.objects.bulk_update(
        [Module(pk=pk, position=position) for position, pk in enumerate(module_ids, start=1)],
        ["position"],
    )
    Lesson.objects.bulk_update(
        [
            Lesson(pk=pk, module_id=entry["id"], position=position)
            for entry in order
            for position, pk in enumerate(entry["lessons"], start=1)
        ],
        ["module", "position"],
    )


def broken_dependencies(path: Path) -> list[tuple[int, int]]:
    """Pairs of module and required module where the required one now comes later."""
    return list(
        Module.requires.through.objects.filter(
            from_module__path=path, to_module__position__gt=F("from_module__position")
        ).values_list("from_module_id", "to_module_id")
    )
