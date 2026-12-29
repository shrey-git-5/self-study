import copy
import json
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pytest
from django.db import connection
from django.test import Client
from django.utils import timezone

from accounts.models import User
from ai.models import AIUsage, GenerationJob
from gemini_stub import PATH, GeminiStub, answer
from learning.models import Goal, LearnerDefaults, Lesson, Module, Path
from learning.schedule import build_schedule
from learning.tasks import generate_path

pytestmark = pytest.mark.django_db
GOAL = {
    "statement": "I want to analyse my spending with Python",
    "level": "new",
    "daily_minutes": 60,
    "language": "en",
    "style": "practical",
}


@pytest.fixture
def user(make_user: Callable[..., User], client: Client) -> User:
    user = make_user()
    client.force_login(user)
    return user


def send(client: Client, method: str, path: str, data: Any = None) -> Any:
    call = getattr(client, method)
    return call(f"/api/v1/{path}", data if data is not None else {}, "application/json")


def create_goal(client: Client, **changes: Any) -> int:
    response = send(client, "post", "goals/", {**GOAL, **changes})
    assert response.status_code == 201, response.content
    goal_id: int = response.json()["id"]
    return goal_id


def create_path(client: Client, **changes: Any) -> dict[str, Any]:
    goal = create_goal(client, **changes)
    assert send(client, "post", f"goals/{goal}/paths/").status_code == 202
    body: dict[str, Any] = client.get(f"/api/v1/paths/{Path.objects.latest('pk').pk}/").json()
    return body


@pytest.mark.usefixtures("user")
class TestGoals:
    def test_creating_a_goal_remembers_the_preferences(self, client: Client) -> None:
        create_goal(client, daily_minutes=90, language="hi")
        defaults = client.get("/api/v1/account/defaults/").json()
        assert defaults == {"daily_minutes": 90, "language": "hi", "style": "practical"}

    def test_reading_defaults_does_not_create_them(self, client: Client) -> None:
        assert client.get("/api/v1/account/defaults/").json()["daily_minutes"] == 30
        assert not LearnerDefaults.objects.exists()
        assert send(client, "patch", "account/defaults/", {"daily_minutes": 30}).status_code == 200
        assert LearnerDefaults.objects.get().daily_minutes == 30

    @pytest.mark.parametrize(
        ("field", "value"),
        [
            ("statement", " "),
            ("statement", "x" * 501),
            ("details", "x" * 1001),
            ("area", "magic"),
            ("level", "wizard"),
            ("daily_minutes", 5),
            ("language", "xx"),
            ("target_date", "2020-01-01"),
        ],
    )
    def test_invalid_goals_are_rejected(self, client: Client, field: str, value: Any) -> None:
        response = send(client, "post", "goals/", {**GOAL, field: value})
        assert response.status_code == 400
        assert list(response.json()) == [field]

    def test_list_does_not_query_for_each_goal(
        self, client: Client, gemini: GeminiStub, django_assert_max_num_queries: Any
    ) -> None:
        for _ in range(3):
            create_path(client)
        with django_assert_max_num_queries(9):
            results = client.get("/api/v1/goals/").json()["results"]
        assert [goal["paths"][0]["total_minutes"] for goal in results] == [240] * 3
        sizes = [module["minutes"] for module in results[0]["paths"][0]["modules"]]
        assert sizes == [105, 90, 45]
        assert {goal["latest_job"]["status"] for goal in results} == {"succeeded"}


@pytest.mark.usefixtures("user")
class TestGeneration:
    def test_a_goal_becomes_a_path_that_can_be_started(
        self, client: Client, gemini: GeminiStub
    ) -> None:
        path = create_path(client)
        assert path["status"] == "active"
        assert path["title"] == PATH["title"]
        assert [len(module["lessons"]) for module in path["modules"]] == [2, 1, 1]
        assert [module["level"] for module in path["modules"]] == ["basic", "medium", "advanced"]
        first, second, _ = path["modules"]
        assert second["requires"] == [first["id"]]
        assert path["broken_dependencies"] == []

    def test_a_path_that_finishes_while_the_goal_is_read_is_not_missed(
        self, client: Client, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        goal = create_goal(client)
        with monkeypatch.context() as patch:
            patch.setattr("learning.tasks.generate_path.delay", lambda job_id: None)
            send(client, "post", f"goals/{goal}/paths/")
        job = str(GenerationJob.objects.get().pk)

        reads: list[str] = []

        def finish_between_reads(execute: Any, sql: str, *args: Any) -> Any:
            table = next(
                (t for t in ("ai_generationjob", "learning_path") if f'FROM "{t}"' in sql), None
            )
            if table and table not in reads:
                reads.append(table)
                if len(reads) == 2:
                    generate_path(job)
            return execute(sql, *args)

        with connection.execute_wrapper(finish_between_reads):
            body = client.get(f"/api/v1/goals/{goal}/").json()
        assert len(reads) == 2
        assert Path.objects.filter(goal=goal).exists()
        assert body["paths"] or body["latest_job"]["status"] == "queued"

    def test_only_study_details_are_sent(
        self, client: Client, user: User, gemini: GeminiStub
    ) -> None:
        User.objects.filter(pk=user.pk).update(name="Asha Verma")
        create_path(client)
        sent = json.dumps(gemini.requests[0])
        assert str(GOAL["statement"]) in sent
        assert user.email not in sent
        assert "Asha" not in sent

    def test_time_available_is_worked_out_from_the_target_date(
        self, client: Client, gemini: GeminiStub
    ) -> None:
        target = timezone.now().date() + timedelta(days=9)
        create_path(client, target_date=str(target))
        learner = json.loads(gemini.requests[0]["contents"][0]["parts"][0]["text"])
        assert learner["available_minutes"] == 600

    def test_regenerating_replaces_the_draft_but_not_the_active_path(
        self, client: Client, gemini: GeminiStub
    ) -> None:
        first = create_path(client)
        goal = first["goal"]["id"]
        for _ in range(2):
            send(client, "post", f"goals/{goal}/paths/", {"change_request": "More practice"})
        assert "More practice" in json.dumps(gemini.requests[-1])
        statuses = sorted(Path.objects.values_list("status", flat=True))
        assert statuses == ["active", "draft"]

    def test_accepting_archives_the_previous_path(self, client: Client, gemini: GeminiStub) -> None:
        first = create_path(client)
        send(client, "post", f"goals/{first['goal']['id']}/paths/")
        draft = Path.objects.get(status="draft")
        assert send(client, "post", f"paths/{draft.pk}/accept/").json()["status"] == "active"
        assert Path.objects.get(pk=first["id"]).status == "archived"
        assert send(client, "post", f"paths/{draft.pk}/accept/").status_code == 409

    @pytest.mark.parametrize(
        "problem", ["forward", "self", "no query", "falling level", "extra", "minutes"]
    )
    def test_a_plan_that_breaks_the_rules_is_never_saved(
        self, client: Client, gemini: GeminiStub, problem: str
    ) -> None:
        plan: Any = copy.deepcopy(PATH)
        if problem == "forward":
            plan["modules"][0]["requires"] = [2]
        elif problem == "self":
            plan["modules"][1]["requires"] = [2]
        elif problem == "no query":
            plan["modules"][0]["lessons"][0]["video_query"] = ""
        elif problem == "falling level":
            plan["modules"][0]["level"] = "advanced"
        elif problem == "extra":
            plan["link"] = "https://example.com"
        else:
            plan["modules"][0]["lessons"][0]["estimated_minutes"] = 0
        gemini.replies = [answer({"path": plan})] * 2
        send(client, "post", f"goals/{create_goal(client)}/paths/")
        job = GenerationJob.objects.get()
        assert (job.status, job.error_code) == ("failed", "invalid_output")
        assert not Path.objects.exists()
        assert AIUsage.objects.count() == 2

    def test_a_corrected_answer_is_used(self, client: Client, gemini: GeminiStub) -> None:
        plan: Any = copy.deepcopy(PATH)
        plan["modules"][0]["requires"] = [2]
        gemini.replies = [answer({"path": plan})]
        create_path(client)
        assert "Module 1 may only require" in json.dumps(gemini.requests[1])

    def test_a_goal_that_cannot_be_taught_is_explained(
        self, client: Client, gemini: GeminiStub
    ) -> None:
        goal = create_goal(client, statement="nonsense")
        send(client, "post", f"goals/{goal}/paths/")
        job = client.get(f"/api/v1/goals/{goal}/").json()["latest_job"]
        assert job["error_code"] == "unsuitable"
        assert "Describe a subject" in job["error"]


@pytest.mark.usefixtures("user")
class TestEditing:
    @pytest.fixture
    def path(self, client: Client, gemini: GeminiStub) -> dict[str, Any]:
        return create_path(client)

    def order(self, path: dict[str, Any]) -> list[dict[str, Any]]:
        return [
            {"id": module["id"], "lessons": [lesson["id"] for lesson in module["lessons"]]}
            for module in path["modules"]
        ]

    def test_modules_and_lessons_can_be_added_changed_and_removed(
        self, client: Client, path: dict[str, Any]
    ) -> None:
        module = send(client, "post", f"paths/{path['id']}/modules/", {"title": "Charts"}).json()
        assert module["position"] == 4
        lesson = {"title": "Bar charts", "estimated_minutes": 30}
        url = f"modules/{module['id']}/lessons/"
        created = send(client, "post", url, lesson).json()
        assert created["position"] == 1
        url = f"lessons/{created['id']}/"
        assert send(client, "patch", url, {"title": "Line charts"}).json()["title"] == "Line charts"
        assert send(client, "patch", url, {"estimated_minutes": 1}).status_code == 400
        assert send(client, "delete", url).status_code == 204
        assert send(client, "delete", f"modules/{module['id']}/").status_code == 204
        assert Module.objects.count() == 3

    def test_reordering_reports_broken_dependencies(
        self, client: Client, path: dict[str, Any]
    ) -> None:
        order = self.order(path)[::-1]
        response = send(client, "put", f"paths/{path['id']}/order/", {"modules": order})
        first, second, third = path["modules"]
        assert [module["id"] for module in response.json()["modules"]] == [
            third["id"],
            second["id"],
            first["id"],
        ]
        broken = response.json()["broken_dependencies"]
        assert sorted(broken, key=lambda item: int(item["module"])) == [
            {"module": second["id"], "requires": first["id"]},
            {"module": third["id"], "requires": second["id"]},
        ]

    def test_a_lesson_can_move_to_another_module(
        self, client: Client, path: dict[str, Any]
    ) -> None:
        order = self.order(path)
        moved = order[0]["lessons"].pop()
        order[1]["lessons"].insert(0, moved)
        send(client, "put", f"paths/{path['id']}/order/", {"modules": order})
        assert Lesson.objects.get(pk=moved).module_id == path["modules"][1]["id"]

    def test_an_incomplete_order_is_refused(self, client: Client, path: dict[str, Any]) -> None:
        order = self.order(path)
        order[0]["lessons"].pop()
        response = send(client, "put", f"paths/{path['id']}/order/", {"modules": order})
        assert response.status_code == 400

    def test_schedule_compares_the_finish_with_the_target(
        self, client: Client, gemini: GeminiStub
    ) -> None:
        today = timezone.now().date()
        path = create_path(client, target_date=str(today + timedelta(days=1)))
        url = f"/api/v1/paths/{path['id']}/schedule/"
        body = client.get(url, {"start": str(today)}).json()
        assert body["total_minutes"] == 240
        assert len(body["days"]) == 4
        assert body["finishes_on"] == str(today + timedelta(days=3))
        assert body["minutes_needed"] == 120
        assert client.get(url).status_code == 400


def test_schedule_splits_lessons_across_days() -> None:
    lessons = [Lesson(pk=1, estimated_minutes=50), Lesson(pk=2, estimated_minutes=30)]
    schedule = build_schedule(lessons, 40, date(2027, 1, 1), None)
    assert [[(s.lesson_id, s.minutes) for s in day.sessions] for day in schedule.days] == [
        [(1, 40)],
        [(1, 10), (2, 30)],
    ]
    assert schedule.minutes_needed is None
    assert build_schedule([], 40, date(2027, 1, 1), None).finishes_on is None


def test_another_learner_cannot_reach_anything(
    client: Client, make_user: Callable[..., User], gemini: GeminiStub
) -> None:
    client.force_login(make_user())
    path = create_path(client)
    module = path["modules"][0]
    goal, path_id = path["goal"]["id"], path["id"]
    lesson = module["lessons"][0]["id"]
    job = GenerationJob.objects.get().pk
    order: dict[str, Any] = {"modules": []}

    client.force_login(make_user("other@example.com"))
    requests = [
        ("get", f"goals/{goal}/"),
        ("delete", f"goals/{goal}/"),
        ("post", f"goals/{goal}/paths/"),
        ("get", f"paths/{path_id}/"),
        ("patch", f"paths/{path_id}/"),
        ("delete", f"paths/{path_id}/"),
        ("post", f"paths/{path_id}/accept/"),
        ("put", f"paths/{path_id}/order/"),
        ("get", f"paths/{path_id}/schedule/"),
        ("post", f"paths/{path_id}/modules/"),
        ("get", f"modules/{module['id']}/"),
        ("patch", f"modules/{module['id']}/"),
        ("delete", f"modules/{module['id']}/"),
        ("post", f"modules/{module['id']}/lessons/"),
        ("get", f"lessons/{lesson}/"),
        ("patch", f"lessons/{lesson}/"),
        ("delete", f"lessons/{lesson}/"),
        ("get", f"jobs/{job}/"),
    ]
    for method, url in requests:
        if method == "get":
            response = client.get(f"/api/v1/{url}")
        else:
            response = send(client, method, url, order)
        assert response.status_code == 404, (method, url)
    assert client.get("/api/v1/goals/").json()["count"] == 0

    client = Client()
    for method, url in [*requests, ("get", "goals/"), ("get", "account/profile/")]:
        response = client.get(f"/api/v1/{url}") if method == "get" else send(client, method, url)
        assert response.status_code == 403, (method, url)
    assert Goal.objects.count() == 1
