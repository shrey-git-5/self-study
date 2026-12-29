from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from typing import Any

import pytest
from django.db import connection
from django.test import Client
from django.utils import timezone
from kombu.exceptions import OperationalError
from pytest_django import Settings

from accounts.models import User
from ai.exceptions import SpendingLimitReached
from ai.jobs import GenerationFailed, highest_cost_usd
from ai.models import AIUsage, DailySpend, GenerationJob
from ai.provider import GeminiProvider
from gemini_stub import GeminiStub, answer, failure
from learning.models import Goal, Path
from learning.paths import generate_draft, request_for, start_generation

pytestmark = pytest.mark.django_db


@pytest.fixture
def goal(make_user: Callable[..., User], client: Client) -> Goal:
    user = make_user()
    client.force_login(user)
    return Goal.objects.create(user=user, statement="Learn Python", level="new")


def generate(client: Client, goal: Goal) -> Any:
    return client.post(f"/api/v1/goals/{goal.pk}/paths/", {}, "application/json")


def test_without_a_key_nothing_is_queued(client: Client, goal: Goal, settings: Settings) -> None:
    settings.GEMINI_API_KEY = ""
    response = generate(client, goal)
    assert response.status_code == 503
    assert response.json()["code"] == "ai_not_configured"
    assert not GenerationJob.objects.exists()
    assert client.get("/api/v1/account/usage/").json()["configured"] is False


def test_usage_and_cost_are_recorded(client: Client, goal: Goal, gemini: GeminiStub) -> None:
    generate(client, goal)
    usage = AIUsage.objects.first()
    assert usage
    assert (usage.input_tokens, usage.output_tokens) == (1000, 2000)
    assert usage.cost_usd == Decimal("0.0053")
    spend = DailySpend.objects.get()
    assert (spend.reserved_usd, spend.spent_usd) == (Decimal(0), Decimal("0.0053"))


@pytest.mark.parametrize(
    ("status", "code"), [(503, "unavailable"), (429, "unavailable"), (400, "rejected")]
)
def test_service_errors_fail_the_job_and_release_the_money(
    client: Client, goal: Goal, gemini: GeminiStub, status: int, code: str
) -> None:
    gemini.replies = [failure(status)]
    generate(client, goal)
    assert GenerationJob.objects.get().error_code == code
    spend = DailySpend.objects.get()
    assert (spend.reserved_usd, spend.spent_usd) == (Decimal(0), Decimal(0))
    assert client.get("/api/v1/account/usage/").json()["used_today"] == 0


def test_another_model_answers_while_the_first_is_overloaded(
    client: Client, goal: Goal, gemini: GeminiStub, settings: Settings
) -> None:
    settings.AI_FALLBACK_MODEL = "other-model"
    gemini.replies = [failure(503)]
    generate(client, goal)
    assert GenerationJob.objects.get().status == "succeeded"
    assert AIUsage.objects.get().model == "other-model"


def test_an_unreachable_service_fails_the_job(
    client: Client, goal: Goal, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GOOGLE_GEMINI_BASE_URL", "http://127.0.0.1:9")
    generate(client, goal)
    assert GenerationJob.objects.get().error_code == "unavailable"


@pytest.mark.parametrize("text", ["", "not json", '{"path": '])
def test_text_that_is_not_json_is_rejected(
    client: Client, goal: Goal, gemini: GeminiStub, text: str
) -> None:
    gemini.replies = [answer(text)] * 2
    generate(client, goal)
    assert GenerationJob.objects.get().error_code == "invalid_output"


def test_daily_limit(client: Client, goal: Goal, gemini: GeminiStub, settings: Settings) -> None:
    settings.AI_DAILY_GENERATIONS_PER_USER = 1
    assert generate(client, goal).status_code == 202
    response = generate(client, goal)
    assert response.status_code == 429
    assert response.json()["code"] == "daily_generation_limit"


def test_spending_limit(client: Client, goal: Goal, gemini: GeminiStub, settings: Settings) -> None:
    settings.AI_DAILY_SPEND_LIMIT_USD = highest_cost_usd(request_for(goal, "")) - Decimal("0.0001")
    response = generate(client, goal)
    assert response.status_code == 429
    assert response.json()["code"] == "spending_limit"
    assert gemini.requests == []


def test_a_second_request_returns_the_job_in_progress(
    client: Client, goal: Goal, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("learning.tasks.generate_path.delay", lambda job_id: None)
    assert generate(client, goal).json()["id"] == generate(client, goal).json()["id"]


def test_a_queue_that_is_down_is_reported(
    client: Client, goal: Goal, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    def refuse(job_id: str) -> None:
        raise OperationalError

    monkeypatch.setattr("learning.tasks.generate_path.delay", refuse)
    assert generate(client, goal).status_code == 503
    assert GenerationJob.objects.get().status == "failed"
    assert DailySpend.objects.get().reserved_usd == 0


def test_an_abandoned_job_is_closed_and_cannot_save_later(
    client: Client, goal: Goal, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("learning.tasks.generate_path.delay", lambda job_id: None)
    job_id = generate(client, goal).json()["id"]
    old = timezone.now() - timedelta(minutes=16)
    GenerationJob.objects.filter(pk=job_id).update(status="running", created_at=old)
    job = GenerationJob.objects.get(pk=job_id)

    assert client.get(f"/api/v1/jobs/{job_id}/").json()["error_code"] == "timed_out"
    with pytest.raises(GenerationFailed):
        generate_draft(job, GeminiProvider())
    assert not Path.objects.exists()


@pytest.mark.django_db(transaction=True)
def test_parallel_requests_cannot_exceed_the_spending_limit(
    make_user: Callable[..., User],
    gemini: GeminiStub,
    settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("learning.tasks.generate_path.delay", lambda job_id: None)
    goals = [
        Goal.objects.create(
            user=make_user(f"learner{number}@example.com"), statement="Learn Python", level="new"
        )
        for number in range(6)
    ]
    settings.AI_DAILY_SPEND_LIMIT_USD = highest_cost_usd(request_for(goals[0], "")) * Decimal("2.5")

    def start(goal: Goal) -> bool:
        try:
            start_generation(goal, "")
            return True
        except SpendingLimitReached:
            return False
        finally:
            connection.close()

    with ThreadPoolExecutor(6) as pool:
        assert sum(pool.map(start, goals)) == 2
