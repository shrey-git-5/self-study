import json
from collections.abc import Callable
from datetime import timedelta
from typing import Any

import pytest
from django.test import Client
from django.utils import timezone
from pytest_django import Settings

from accounts.models import User
from ai.models import AIUsage, GenerationJob
from gemini_stub import NOTES, GeminiStub, answer, failure, quiz
from learning.models import Lesson, Path
from learning.tests.test_paths import create_path, send
from study.models import KnowledgeTest, OwnNote, Question, VideoNotes
from videos.finding import refresh_details
from videos.models import LessonVideo, Video

pytestmark = pytest.mark.django_db


@pytest.fixture
def user(make_user: Callable[..., User], client: Client) -> User:
    user = make_user()
    client.force_login(user)
    return user


@pytest.fixture
def path(client: Client, user: User, gemini: GeminiStub) -> dict[str, Any]:
    path = create_path(client)
    gemini.requests.clear()
    return path


@pytest.fixture
def lesson(path: dict[str, Any]) -> int:
    lesson: int = path["modules"][0]["lessons"][0]["id"]
    return lesson


def study(client: Client, lesson: int) -> dict[str, Any]:
    body: dict[str, Any] = client.get(f"/api/v1/lessons/{lesson}/study/").json()
    return body


def with_video(client: Client, lesson: int) -> dict[str, Any]:
    """Find videos and choose the first."""
    assert send(client, "post", f"lessons/{lesson}/videos/").status_code == 202
    first: dict[str, Any] = study(client, lesson)["videos"][0]["video"]
    choice = {"youtube_id": first["youtube_id"]}
    assert send(client, "put", f"lessons/{lesson}/video/", choice).status_code == 204
    return first


class TestVideos:
    def test_suggestions_are_ranked_and_fit_a_lesson(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        send(client, "post", f"lessons/{lesson}/videos/")
        body = study(client, lesson)
        assert body["jobs"]["videos"]["status"] == "succeeded"
        # The stub reverses the order. One video cannot be embedded, one is too short to teach and
        # one too long for a lesson.
        assert [item["video"]["youtube_id"] for item in body["videos"]] == [
            "testvideo02",
            "testvideo01",
        ]
        assert body["videos"][0]["why"] == "It covers the whole lesson."
        assert body["videos"][0]["video"]["seconds"] == 18 * 60
        assert gemini.searches == ["python variables and types for beginners"]

    def test_a_ranking_that_fails_keeps_the_order_of_youtube(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        gemini.replies = [answer({"picks": [{"id": "invented", "why": "It does not exist."}]})] * 2
        send(client, "post", f"lessons/{lesson}/videos/")
        videos = study(client, lesson)["videos"]
        assert [item["video"]["youtube_id"] for item in videos] == ["testvideo01", "testvideo02"]
        assert {item["why"] for item in videos} == {""}

    @pytest.mark.parametrize(
        ("reason", "code"),
        [("quotaExceeded", "youtube_limit"), ("backendError", "youtube_unavailable")],
    )
    def test_youtube_errors_are_explained(
        self, client: Client, lesson: int, gemini: GeminiStub, reason: str, code: str
    ) -> None:
        gemini.youtube_error = reason
        send(client, "post", f"lessons/{lesson}/videos/")
        assert study(client, lesson)["jobs"]["videos"]["error_code"] == code
        response = client.get(f"/api/v1/lessons/{lesson}/videos/search/", {"q": "python types"})
        assert response.json()["code"] == code

    def test_our_own_limit_stops_searches_but_not_links(
        self, client: Client, lesson: int, gemini: GeminiStub, settings: Settings
    ) -> None:
        settings.YOUTUBE_DAILY_SEARCHES = 1
        url = f"/api/v1/lessons/{lesson}/videos/search/"
        assert len(client.get(url, {"q": "python types"}).json()) == 4
        # The same words are answered from the cache.
        assert client.get(url, {"q": "python types"}).status_code == 200
        assert client.get(url, {"q": "something else"}).status_code == 429
        link = "https://youtu.be/testvideo01?t=10"
        assert client.get(url, {"q": link}).json()[0]["title"] == "Python variables in one lesson"
        assert gemini.searches == ["python types"]

    def test_without_a_key_it_says_so(
        self, client: Client, lesson: int, settings: Settings
    ) -> None:
        settings.YOUTUBE_API_KEY = ""
        response = send(client, "post", f"lessons/{lesson}/videos/")
        assert (response.status_code, response.json()["code"]) == (503, "videos_not_configured")

    def test_choosing_another_video_starts_it_from_the_beginning(
        self, client: Client, lesson: int
    ) -> None:
        with_video(client, lesson)
        send(client, "put", f"lessons/{lesson}/progress/", {"position_seconds": 90})
        choice = {"youtube_id": "testvideo01"}
        send(client, "put", f"lessons/{lesson}/video/", choice)
        body = study(client, lesson)
        chosen = [item["video"]["youtube_id"] for item in body["videos"] if item["is_chosen"]]
        assert chosen == ["testvideo01"]
        assert body["progress"]["position_seconds"] == 0

    def test_only_a_video_from_a_search_can_be_chosen(self, client: Client, lesson: int) -> None:
        choice = {"youtube_id": "unknown0001"}
        assert send(client, "put", f"lessons/{lesson}/video/", choice).status_code == 400

    def test_old_details_are_renewed_and_missing_videos_dropped(
        self, client: Client, lesson: int
    ) -> None:
        with_video(client, lesson)
        Video.objects.filter(youtube_id="testvideo01").update(youtube_id="gonevideo01")
        Video.objects.update(title="Old title", fetched_at=timezone.now() - timedelta(days=29))
        refresh_details(timezone.now())
        assert not Video.objects.filter(youtube_id="gonevideo01").exists()
        assert Video.objects.get(youtube_id="testvideo02").title == "Types, step by step"
        assert LessonVideo.objects.count() == 1


class TestProgress:
    def test_a_completed_lesson_moves_the_path_on(
        self, client: Client, path: dict[str, Any], lesson: int
    ) -> None:
        def summary() -> dict[str, Any]:
            found: dict[str, Any] = client.get("/api/v1/goals/").json()["results"][0]["paths"][0]
            return found

        assert (summary()["lesson_count"], summary()["completed_count"]) == (4, 0)
        assert summary()["opened_at"] is None
        send(client, "put", f"lessons/{lesson}/progress/", {})
        assert summary()["opened_at"]
        assert summary()["next_lesson"]["id"] == lesson
        send(client, "put", f"lessons/{lesson}/progress/", {"completed": True})
        assert summary()["completed_count"] == 1
        assert summary()["next_lesson"]["title"] == "A tip calculator"
        saved = client.get(f"/api/v1/paths/{path['id']}/").json()["modules"][0]["lessons"]
        assert [item["completed"] for item in saved] == [True, False]
        # Saving the place later does not undo it.
        send(client, "put", f"lessons/{lesson}/progress/", {"position_seconds": 5})
        assert summary()["completed_count"] == 1
        send(client, "put", f"lessons/{lesson}/progress/", {"completed": False})
        assert summary()["completed_count"] == 0


class TestNotes:
    def test_notes_are_written_once_for_a_video(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        video = with_video(client, lesson)
        assert send(client, "post", f"lessons/{lesson}/notes/").status_code == 202
        notes = study(client, lesson)["notes"]
        assert notes["summary"] == NOTES["summary"]
        assert notes["sections"][0]["points"][1]["at"] == 182
        sent = gemini.requests[-1]["contents"][0]["parts"]
        assert sent[0]["fileData"]["file_uri"].endswith(video["youtube_id"])
        count = len(gemini.requests)
        assert send(client, "post", f"lessons/{lesson}/notes/").status_code == 200
        assert len(gemini.requests) == count

    def test_times_after_the_end_are_refused(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        with_video(client, lesson)
        late = {**NOTES, "key_points": [{"text": "Never said here.", "at": "59:00"}]}
        gemini.replies = [answer(late)] * 2
        send(client, "post", f"lessons/{lesson}/notes/")
        assert study(client, lesson)["jobs"]["notes"]["error_code"] == "invalid_output"
        assert not VideoNotes.objects.exists()

    def test_a_video_the_ai_cannot_open_is_explained(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        with_video(client, lesson)
        empty = {**NOTES, "could_watch": False, "key_points": [], "sections": []}
        gemini.replies = [answer(empty)]
        send(client, "post", f"lessons/{lesson}/notes/")
        assert study(client, lesson)["jobs"]["notes"]["error_code"] == "video_unreadable"

    def test_a_long_video_is_refused_before_it_costs_anything(
        self, client: Client, lesson: int
    ) -> None:
        with_video(client, lesson)
        Video.objects.update(seconds=41 * 60)
        used = AIUsage.objects.count()
        response = send(client, "post", f"lessons/{lesson}/notes/")
        assert response.status_code == 400
        assert "40 minutes" in response.json()["detail"]
        assert AIUsage.objects.count() == used

    def test_notes_need_a_video(self, client: Client, lesson: int) -> None:
        assert send(client, "post", f"lessons/{lesson}/notes/").status_code == 400

    def test_own_notes_are_kept_with_their_moment(self, client: Client, lesson: int) -> None:
        with_video(client, lesson)
        note = {"text": "Ask about floats", "at_seconds": 75}
        created = send(client, "post", f"lessons/{lesson}/own-notes/", note).json()
        assert (created["at_seconds"], created["youtube_id"]) == (75, "testvideo02")
        library = client.get("/api/v1/notes/").json()["results"]
        assert [item["own_notes"][0]["text"] for item in library] == ["Ask about floats"]
        assert client.delete(f"/api/v1/own-notes/{created['id']}/").status_code == 204
        assert client.get("/api/v1/notes/").json()["results"] == []

    def test_the_library_does_not_query_for_each_lesson(
        self, client: Client, path: dict[str, Any], django_assert_max_num_queries: Any
    ) -> None:
        for lesson in Lesson.objects.all():
            send(client, "post", f"lessons/{lesson.pk}/own-notes/", {"text": "Note"})
        with django_assert_max_num_queries(6):
            assert client.get("/api/v1/notes/").json()["count"] == 4


class TestQuestions:
    def test_an_answer_uses_the_notes_and_earlier_questions(
        self, client: Client, user: User, lesson: int, gemini: GeminiStub
    ) -> None:
        with_video(client, lesson)
        send(client, "post", f"lessons/{lesson}/questions/", {"text": "What is a type?"})
        first = study(client, lesson)["questions"][0]
        assert (first["from_video"], first["times"]) == (False, [])
        send(client, "post", f"lessons/{lesson}/notes/")
        send(client, "post", f"lessons/{lesson}/questions/", {"text": "And a variable?"})
        second = study(client, lesson)["questions"][1]
        assert second["answer"] == "About your question: And a variable?"
        assert (second["from_video"], second["times"]) == (True, [75])
        sent = json.loads(gemini.requests[-1]["contents"][0]["parts"][0]["text"])
        assert sent["earlier"][0]["question"] == "What is a type?"
        assert "x = 5" in sent["video_notes"]
        assert user.email not in json.dumps(gemini.requests)

    def test_it_cannot_claim_that_an_unseen_video_says_something(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        claim = {"answer": "The video shows it.", "from_video": True, "times": ["0:10"]}
        gemini.replies = [answer(claim)] * 2
        send(client, "post", f"lessons/{lesson}/questions/", {"text": "Where is it?"})
        body = study(client, lesson)
        assert body["questions"][0]["answer"] == ""
        assert body["jobs"]["answer"]["error_code"] == "invalid_output"

    def test_asking_again_replaces_a_question_without_an_answer(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        gemini.replies = [failure(503)]
        send(client, "post", f"lessons/{lesson}/questions/", {"text": "What is a type?"})
        assert study(client, lesson)["jobs"]["answer"]["status"] == "failed"
        send(client, "post", f"lessons/{lesson}/questions/", {"text": "What is a type?"})
        body = study(client, lesson)
        assert [item["answer"] != "" for item in body["questions"]] == [True]

    def test_one_question_at_a_time(
        self, client: Client, lesson: int, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr("study.tasks.answer_question.delay", lambda job_id: None)
        url = f"lessons/{lesson}/questions/"
        assert send(client, "post", url, {"text": "One?"}).status_code == 202
        assert send(client, "post", url, {"text": "Two?"}).status_code == 400
        assert Question.objects.count() == 1

    def test_a_refused_question_is_not_kept(
        self, client: Client, lesson: int, settings: Settings
    ) -> None:
        settings.AI_DAILY_GENERATIONS_PER_USER = 0
        url = f"lessons/{lesson}/questions/"
        assert send(client, "post", url, {"text": "One?"}).status_code == 429
        assert not Question.objects.exists()


class TestTests:
    def test_answers_stay_secret_until_the_test_is_sent(self, client: Client, lesson: int) -> None:
        test = send(client, "post", f"lessons/{lesson}/test/").json()
        url = f"tests/{test['id']}/"
        body = client.get(f"/api/v1/{url}").json()
        assert body["job"]["status"] == "succeeded"
        assert [set(question) for question in body["questions"]] == [{"prompt", "options"}] * 5

        answers: list[int | None] = [
            question["options"].index("int") for question in body["questions"]
        ]
        assert send(client, "post", f"{url}answers/", {"answers": answers[:4]}).status_code == 400
        answers[1] = None
        result = send(client, "post", f"{url}answers/", {"answers": answers}).json()
        assert result["correct_count"] == 4
        assert result["questions"][1]["explanation"]
        assert result["questions"][1]["lesson_id"] == lesson
        # A second try does not change the result.
        again = send(client, "post", f"{url}answers/", {"answers": [0] * 5}).json()
        assert again["answers"] == answers
        assert client.get("/api/v1/tests/").json()["results"][0]["correct_count"] == 4

    def test_the_final_test_is_compared_with_the_first(
        self, client: Client, path: dict[str, Any], gemini: GeminiStub
    ) -> None:
        def take(kind: str, answers: list[int | None]) -> dict[str, Any]:
            test = send(client, "post", f"paths/{path['id']}/tests/", {"kind": kind}).json()
            url = f"tests/{test['id']}/answers/"
            result: dict[str, Any] = send(client, "post", url, {"answers": answers}).json()
            return result

        assert take("start", [None] * 10)["starting_test"] is None
        final = take("final", [None] * 10)
        assert final["starting_test"]["correct_count"] == 0
        sent = json.loads(gemini.requests[-1]["contents"][0]["parts"][0]["text"])
        assert len(sent["already_asked"]) == 10
        assert [item["level"] for item in sent["lessons"]] == [
            "Basic",
            "Basic",
            "Medium",
            "Advanced",
        ]

    def test_an_unfinished_test_is_opened_again(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        first = send(client, "post", f"lessons/{lesson}/test/").json()
        assert send(client, "post", f"lessons/{lesson}/test/").json()["id"] == first["id"]
        assert len(gemini.requests) == 1

    @pytest.mark.parametrize("problem", ["count", "same options", "unknown lesson"])
    def test_a_faulty_test_is_never_saved(
        self, client: Client, lesson: int, gemini: GeminiStub, problem: str
    ) -> None:
        questions = quiz(5, 1)
        if problem == "count":
            questions.pop()
        elif problem == "same options":
            questions[0]["options"][1] = "INT"
        else:
            questions[0]["lesson"] = 2
        gemini.replies = [answer({"questions": questions})] * 2
        test = send(client, "post", f"lessons/{lesson}/test/").json()
        body = client.get(f"/api/v1/tests/{test['id']}/").json()
        assert body["questions"] == []
        assert body["job"]["error_code"] == "invalid_output"


def test_another_learner_cannot_reach_a_lesson(
    client: Client, make_user: Callable[..., User], path: dict[str, Any], lesson: int
) -> None:
    with_video(client, lesson)
    note = send(client, "post", f"lessons/{lesson}/own-notes/", {"text": "Mine"}).json()["id"]
    test = send(client, "post", f"lessons/{lesson}/test/").json()["id"]
    jobs = GenerationJob.objects.count()
    requests = [
        ("get", f"lessons/{lesson}/study/"),
        ("put", f"lessons/{lesson}/progress/"),
        ("post", f"lessons/{lesson}/videos/"),
        ("get", f"lessons/{lesson}/videos/search/?q=python"),
        ("put", f"lessons/{lesson}/video/"),
        ("post", f"lessons/{lesson}/notes/"),
        ("post", f"lessons/{lesson}/own-notes/"),
        ("post", f"lessons/{lesson}/questions/"),
        ("post", f"lessons/{lesson}/test/"),
        ("delete", f"own-notes/{note}/"),
        ("post", f"paths/{path['id']}/tests/"),
        ("get", f"tests/{test}/"),
        ("post", f"tests/{test}/answers/"),
    ]
    lists = [("get", "notes/"), ("get", "tests/")]
    other = Client()
    other.force_login(make_user("other@example.com"))
    for visitor, expected in ((other, 404), (Client(), 403)):
        for method, url in requests:
            if method == "get":
                response: Any = visitor.get(f"/api/v1/{url}")
            else:
                response = send(visitor, method, url, {"kind": "start", "answers": [], "text": "x"})
            assert response.status_code == expected, (method, url)
    for _, url in lists:
        assert other.get(f"/api/v1/{url}").json()["count"] == 0
        assert Client().get(f"/api/v1/{url}").status_code == 403
    assert OwnNote.objects.count() == 1
    assert GenerationJob.objects.count() == jobs
    assert KnowledgeTest.objects.get().submitted_at is None
    assert Path.objects.count() == 1
