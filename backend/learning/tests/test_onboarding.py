import json
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pytest
from django.test import Client
from django.utils import timezone

from accounts.models import User
from gemini_stub import GeminiStub
from learning.models import Goal, LearnerProfile, Lesson
from learning.schedule import build_schedule

pytestmark = pytest.mark.django_db
URL = "/api/v1/account/onboarding/"
CHEMISTRY = {"name": "Organic chemistry", "area": "science"}
SPANISH = {"name": "Spanish", "area": "languages"}


@pytest.fixture
def user(make_user: Callable[..., User], client: Client) -> User:
    user = make_user()
    client.force_login(user)
    return user


def save(client: Client, expected: int = 200, **answers: Any) -> dict[str, Any]:
    response = client.patch(URL, answers, content_type="application/json")
    assert response.status_code == expected, response.content
    body: dict[str, Any] = response.json()
    return body


def create_goal(client: Client, status: int = 201, **answers: Any) -> dict[str, Any]:
    goal = {"statement": "Organic chemistry", "level": "new", **answers}
    response = client.post("/api/v1/goals/", goal, content_type="application/json")
    assert response.status_code == status, response.content
    body: dict[str, Any] = response.json()
    return body


@pytest.mark.usefixtures("user")
class TestQuestions:
    def test_each_step_is_kept_for_the_next_visit(self, client: Client) -> None:
        assert client.get(URL).json()["status"] == "open"
        assert not LearnerProfile.objects.exists()
        save(client, stage="student", background="B.Sc. Chemistry", step=2)
        save(client, topics=[CHEMISTRY, SPANISH], step=3)
        assert client.get(URL).json() == {
            "stage": "student",
            "background": "B.Sc. Chemistry",
            "topics": [CHEMISTRY, SPANISH],
            "purpose": "",
            "details": "",
            "step": 3,
            "status": "open",
        }

    def test_skipping_keeps_the_answers(self, client: Client) -> None:
        save(client, stage="graduate", step=2)
        assert save(client, status="skipped")["stage"] == "graduate"
        assert client.get(URL).json()["status"] == "skipped"

    def test_creating_a_goal_finishes_and_keeps_the_other_topics(self, client: Client) -> None:
        save(client, topics=[CHEMISTRY, SPANISH], purpose="exam", details="JEE Advanced", step=4)
        create_goal(client, purpose="exam", details="JEE Advanced", area="science")
        profile = client.get(URL).json()
        assert profile["status"] == "finished"
        assert profile["topics"] == [SPANISH]
        assert (profile["purpose"], profile["details"]) == ("", "")
        # Finished questions stay finished, and the profile can still be edited.
        save(client, 400, status="skipped")
        assert save(client, stage="professional", background="Nurse")["background"] == "Nurse"

    @pytest.mark.parametrize(
        "answers",
        [
            {"stage": "school"},
            {"background": "x" * 151},
            {"topics": [CHEMISTRY, {"name": "organic CHEMISTRY"}]},
            {"topics": [{"name": " "}]},
            {"topics": [{"name": str(number)} for number in range(11)]},
            {"step": 5},
            {"status": "finished"},
        ],
    )
    def test_invalid_answers_are_rejected(self, client: Client, answers: Any) -> None:
        assert list(save(client, 400, **answers)) == list(answers)

    def test_an_unlisted_purpose_needs_words(self, client: Client) -> None:
        assert list(create_goal(client, 400, purpose="other")) == ["details"]
        create_goal(client, purpose="other", details="Read my grandmother's letters")


def test_answers_belong_to_one_learner(client: Client, make_user: Callable[..., User]) -> None:
    client.force_login(make_user())
    save(client, stage="student", topics=[SPANISH])
    client.force_login(make_user("other@example.com"))
    assert client.get(URL).json()["topics"] == []
    save(client, stage="graduate")
    assert LearnerProfile.objects.get(user__email="learner@example.com").stage == "student"


@pytest.mark.usefixtures("user")
class TestPlanning:
    def test_the_answers_shape_the_request(self, client: Client, gemini: GeminiStub) -> None:
        save(client, stage="professional", background="Nurse")
        goal = create_goal(
            client,
            statement="Pharmacology",
            purpose="exam",
            details="Unit 3 only",
            level="some",
            daily_minutes=None,
            target_date=str(timezone.now().date() + timedelta(days=9)),
        )
        client.post(f"/api/v1/goals/{goal['id']}/paths/", content_type="application/json")
        learner = json.loads(gemini.requests[0]["contents"][0]["parts"][0]["text"])
        assert learner["topic"] == "Pharmacology"
        assert learner["purpose"] == "Prepare for an exam"
        assert learner["details"] == "Unit 3 only"
        assert (learner["learner_is"], learner["background"]) == ("Working professional", "Nurse")
        assert learner["current_level"] == "Some knowledge"
        assert learner["minutes_per_day"] == "flexible"
        assert learner["available_minutes"] is None

    def test_the_pace_can_change_later_and_nothing_else(self, client: Client) -> None:
        url = f"/api/v1/goals/{create_goal(client, daily_minutes=None)['id']}/"

        def change(body: Any) -> int:
            return client.patch(url, body, content_type="application/json").status_code

        assert change({"daily_minutes": 60, "statement": "Something else"}) == 200
        goal = Goal.objects.get()
        assert (goal.daily_minutes, goal.statement) == (60, "Organic chemistry")
        assert change({"daily_minutes": 5}) == 400
        assert change({}) == 400
        assert change({"daily_minutes": None}) == 200


def test_a_flexible_pace_has_a_total_and_no_finish() -> None:
    schedule = build_schedule([Lesson(pk=1, estimated_minutes=50)], None, date(2027, 1, 1), None)
    assert (schedule.days, schedule.total_minutes, schedule.finishes_on) == ([], 50, None)
