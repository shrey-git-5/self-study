import json
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pytest
from django.test import Client
from django.utils import timezone
from pytest_django import Settings

from accounts.models import User
from ai.models import AIUsage, GenerationJob
from ai.provider import GeminiProvider
from gemini_stub import HINDI, NOTES, VIDEOS, GeminiStub, answer, failure, quiz
from learning.languages import strays
from learning.models import Goal, Language, Lesson, Path
from learning.tests.test_paths import create_path, send
from study.handwriting import _Writer, pdf
from study.models import KnowledgeTest, OwnNote, Question, VideoNotes
from study.translation import translated
from videos.finding import _channels_first, _understood, popular_first, refresh_details
from videos.models import LessonVideo, Video
from videos.youtube import Details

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
        # The second has more views. One video cannot be embedded, one is too short to teach and
        # one too long for a lesson.
        assert [item["video"]["youtube_id"] for item in body["videos"]] == [
            "testvideo02",
            "testvideo01",
        ]
        assert body["videos"][0]["why"] == "It covers the whole lesson."
        first, second = (item["video"] for item in body["videos"])
        assert (first["seconds"], first["view_count"]) == (18 * 60, 250_000)
        # The first channel hides its number.
        assert (first["subscriber_count"], second["subscriber_count"]) == (None, 48_000)
        assert gemini.searches == ["python variables and types for beginners"]

    def test_views_and_subscribers_take_turns(self) -> None:
        def video(name: str, views: int | None, subscribers: int | None) -> Details:
            return Details(name, "", "", "", date(2026, 1, 1), 600, "", views, subscribers)

        videos = [
            video("small", 10, 10),
            video("big channel", 20, 9_000_000),
            video("hidden", None, None),
            video("viral", 5_000_000, 100),
            video("well known", 900_000, 1_000_000),
        ]
        ordered = [item.youtube_id for item in popular_first(videos)]
        assert ordered == ["viral", "big channel", "well known", "small", "hidden"]

    def test_a_ranking_that_fails_keeps_the_order_of_youtube(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        gemini.replies = [answer({"videos": [{"id": "invented", "fit": "teaches"}]})] * 2
        send(client, "post", f"lessons/{lesson}/videos/")
        videos = study(client, lesson)["videos"]
        assert [item["video"]["youtube_id"] for item in videos] == ["testvideo01", "testvideo02"]
        assert {item["why"] for item in videos} == {""}

    def test_only_videos_that_teach_the_lesson_are_shown(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        verdicts = [
            {"id": "testvideo02", "fit": "off_topic"},
            {"id": "testvideo01", "fit": "teaches"},
        ]
        gemini.replies = [answer({"videos": verdicts})]
        send(client, "post", f"lessons/{lesson}/videos/")
        videos = study(client, lesson)["videos"]
        assert [item["video"]["youtube_id"] for item in videos] == ["testvideo01"]

    def test_the_first_video_covers_the_whole_lesson(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        # The second has more views.
        verdicts = [{"id": "testvideo02", "fit": "part"}, {"id": "testvideo01", "fit": "teaches"}]
        gemini.replies = [answer({"videos": verdicts})]
        send(client, "post", f"lessons/{lesson}/videos/")
        videos = study(client, lesson)["videos"]
        assert [item["video"]["youtube_id"] for item in videos] == ["testvideo01", "testvideo02"]

    def test_a_known_language_is_not_left_to_the_ai(
        self, client: Client, lesson: int, gemini: GeminiStub, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        names = ["testvideo01", "testvideo02"]
        verdicts = [{"id": name, "fit": "third_language"} for name in names]
        gemini.replies = [answer({"videos": verdicts})]
        monkeypatch.setitem(VIDEOS[0]["snippet"], "defaultAudioLanguage", "en-IN")
        monkeypatch.delitem(VIDEOS[1]["snippet"], "defaultAudioLanguage", raising=False)
        send(client, "post", f"lessons/{lesson}/videos/")
        shown = [item["video"]["youtube_id"] for item in study(client, lesson)["videos"]]
        assert shown == [VIDEOS[0]["id"]]

    def test_one_channel_does_not_fill_the_list(self) -> None:
        videos = [
            Details(name, "", channel, "", date(2026, 1, 1), 600, "", 1, 1)
            for name, channel in [("a", "One"), ("b", "One"), ("c", "Two"), ("d", "One")]
        ]
        assert [item.youtube_id for item in _channels_first(videos)] == ["a", "c", "b", "d"]

    @pytest.mark.parametrize(
        ("spoken", "language", "understood"),
        [
            ("te", "en", False),
            ("en-GB", "en", True),
            ("", "en", True),
            ("hi", "hi", True),
            ("en", "hi", True),
            ("te", "hi", False),
        ],
    )
    def test_videos_in_a_third_language_are_left_out(
        self, spoken: str, language: str, understood: bool
    ) -> None:
        video = Details("a", "", "", "", date(2026, 1, 1), 600, spoken, 1, 1)
        assert _understood(video, language) is understood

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

    def test_the_summary_retells_the_video(self, client: Client, lesson: int) -> None:
        with_video(client, lesson)
        send(client, "post", f"lessons/{lesson}/notes/")
        notes = study(client, lesson)["notes"]
        assert [part["at"] for part in notes["summary_parts"]] == [30, 180]
        assert notes["terms"][0]["term"] == "type"
        assert len(notes["sections"][0]["steps"]) == 3
        assert notes["outdated"] is False

    def test_older_notes_can_be_written_again(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        with_video(client, lesson)
        send(client, "post", f"lessons/{lesson}/notes/")
        section = {"heading": "Old", "points": [{"text": "Old point", "at": 1, "source": "both"}]}
        VideoNotes.objects.update(summary_parts=[], terms=[], sections=[section])
        old = study(client, lesson)["notes"]
        assert (old["outdated"], old["sections"][0]["steps"]) == (True, [])
        assert client.get(f"/api/v1/lessons/{lesson}/notes.pdf").status_code == 200
        assert send(client, "post", f"lessons/{lesson}/notes/").status_code == 202
        assert study(client, lesson)["notes"]["outdated"] is False
        assert VideoNotes.objects.count() == 1

    def test_the_notes_are_a_pdf(self, client: Client, lesson: int) -> None:
        url = f"/api/v1/lessons/{lesson}/notes.pdf"
        with_video(client, lesson)
        assert client.get(url).status_code == 404
        send(client, "post", f"lessons/{lesson}/notes/")
        shown = client.get(url)
        assert shown.content.startswith(b"%PDF")
        assert shown["Content-Type"] == "application/pdf"
        assert shown["Content-Disposition"] == 'inline; filename="variables-and-types-notes.pdf"'
        assert client.get(url, {"download": "1"})["Content-Disposition"].startswith("attachment")

    @pytest.mark.parametrize("language", Language.values)
    def test_every_language_has_letters_for_the_pdf(self, language: str) -> None:
        word = {
            "hi": "व्यापार", "bn": "বাণিজ্য", "gu": "વેપાર", "kn": "ವ್ಯಾಪಾರ", "ml": "വ്യാപാരം",
            "mr": "व्यापार", "pa": "ਵਪਾਰ", "ta": "வர்த்தகம்", "te": "వ్యాపారం", "ur": "تجارت",
            "ar": "تجارة", "en": "trade",
            "fr": "œuvre", "de": "Straße", "pt": "ação", "es": "año",
        }[language]  # fmt: skip
        text = f"{word} ₹200 → π 🚀"
        point: dict[str, Any] = {"text": text * 40, "at": 5, "source": "both"}
        notes = VideoNotes(
            video=Video(youtube_id="testvideo01", title=text, channel=text, seconds=60),
            language=language,
            key_points=[point],
            terms=[{"term": word, "meaning": text, "at": 5}],
            sections=[{"heading": text, "points": [point] * 9, "steps": [text * 9] * 3}],
        )
        writer = _Writer(language, text)
        assert writer._clean(text) == f"{word} ₹200 → π"
        assert pdf(notes, text, {(text, point["text"])}).startswith(b"%PDF")

    def test_notes_are_translated_from_the_english_ones(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        with_video(client, lesson)
        Goal.objects.update(language=Language.HINDI)
        # Not a translation.
        same = {"lines": [{"number": number, "text": "Still English"} for number in range(1, 16)]}
        gemini.replies = [answer(NOTES), answer(same), answer(same)]
        send(client, "post", f"lessons/{lesson}/notes/")
        assert study(client, lesson)["jobs"]["notes"]["error_code"] == "invalid_output"
        assert study(client, lesson)["notes"] is None

        # The video is not watched again.
        gemini.requests.clear()
        send(client, "post", f"lessons/{lesson}/notes/")
        assert len(gemini.requests) == 1
        assert "fileData" not in json.dumps(gemini.requests)
        notes = study(client, lesson)["notes"]
        assert notes["summary"] == f"{HINDI}: {NOTES['summary']}"
        assert notes["terms"][0]["term"].endswith(": type")
        assert notes["sections"][0]["steps"][2].endswith(": Write the value")
        assert notes["sections"][0]["points"][1] == {
            "text": f"{HINDI}: type(x) shows the kind of value.",
            "at": 182,
            "source": "shown",
        }
        assert notes["outdated"] is False

    @pytest.mark.parametrize(
        ("text", "language", "found"),
        [
            ("एक 買 लिमिट ऑर्डर (buy limit order)", "hi", {"買"}),
            ("वांछ\u09bfत मूल्य", "hi", {"\u09bf"}),
            ("चौड़ाई को θ से गुणा करें, 1ª बार, ₹500।", "hi", set()),
            ("Où est le mot voilé ? Дж", "fr", {"Д", "ж"}),
            ("یہ ایک جملہ ہے", "ur", set()),
        ],
    )
    def test_letters_of_another_script_are_found(
        self, text: str, language: str, found: set[str]
    ) -> None:
        assert strays(text, language, "Multiply the width by θ.") == found

    @pytest.mark.parametrize("second", ["खरीदना", "अब भी 買"])
    def test_a_stray_letter_is_asked_about_once(
        self, path: dict[str, Any], gemini: GeminiStub, second: str
    ) -> None:
        job = GenerationJob.objects.get()
        texts = ["यह एक 買 है", second]
        gemini.replies = [answer({"lines": [{"number": 1, "text": text}]}) for text in texts]
        new = translated(job, GeminiProvider(), {"summary": "To buy"}, Language.HINDI)
        assert len(gemini.requests) == 2
        assert new == {"summary": second}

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
        assert [set(question) for question in body["questions"]] == [
            {"prompt", "options", "level"}
        ] * 9

        answers: list[int | None] = [
            question["options"].index("int") for question in body["questions"]
        ]
        assert send(client, "post", f"{url}answers/", {"answers": answers[:8]}).status_code == 400
        answers[1] = None
        result = send(client, "post", f"{url}answers/", {"answers": answers}).json()
        assert result["correct_count"] == 8
        assert result["questions"][1]["explanation"]
        assert result["questions"][1]["lesson_id"] == lesson
        # A second try does not change the result.
        again = send(client, "post", f"{url}answers/", {"answers": [0] * 9}).json()
        assert again["answers"] == answers
        assert client.get("/api/v1/tests/").json()["results"][0]["correct_count"] == 8

    def test_the_result_shows_what_to_study(self, client: Client, lesson: int) -> None:
        with_video(client, lesson)
        send(client, "post", f"lessons/{lesson}/notes/")
        test = send(client, "post", f"lessons/{lesson}/test/").json()
        url = f"tests/{test['id']}/"
        questions = client.get(f"/api/v1/{url}").json()["questions"]
        assert [item["level"] for item in questions] == (
            ["basic"] * 3 + ["medium"] * 3 + ["advanced"] * 3
        )
        assert client.get(f"/api/v1/{url}notes.pdf").status_code == 404
        # Two of the advanced ones are wrong, and one medium.
        answers: list[int | None] = [item["options"].index("int") for item in questions]
        answers[5] = answers[6] = answers[8] = None
        result = send(client, "post", f"{url}answers/", {"answers": answers}).json()["result"]
        assert (result["correct"], result["total"]) == (6, 9)
        assert [(item["level"], item["correct"]) for item in result["levels"]] == [
            ("basic", 3),
            ("medium", 2),
            ("advanced", 1),
        ]
        medium, advanced = result["weak_points"]
        assert (medium["questions"], advanced["questions"]) == ([5], [6, 8])
        assert advanced["topic"] == "Whole numbers, advanced"
        assert advanced["study"] == "Go over what type() returns."
        assert advanced["notes"] == [
            {"heading": "Names and values", "text": "type(x) shows the kind of value.", "at": 182}
        ]
        assert (result["youtube_id"], result["has_notes_pdf"]) == ("testvideo02", True)
        plain = client.get(f"/api/v1/lessons/{lesson}/notes.pdf").content
        highlighted = client.get(f"/api/v1/{url}notes.pdf")
        assert highlighted.status_code == 200
        assert len(highlighted.content) > len(plain)

    def test_questions_with_a_wrong_key_are_left_out(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        # The fourth has two right options and the fifth another one than its key.
        found = {4: [1, 2], 5: [3]}
        answers = [
            {"number": number, "working": "Worked out.", "correct": found.get(number, [1])}
            for number in range(1, 10)
        ]
        gemini.replies = [answer({"questions": quiz(3, 1)}), answer({"answers": answers})]
        send(client, "post", f"lessons/{lesson}/test/")
        # The check is not told the key.
        assert "correct" not in gemini.requests[1]["contents"][0]["parts"][0]["text"]
        levels = [question["level"] for question in KnowledgeTest.objects.get().questions]
        assert levels == ["basic"] * 3 + ["medium"] + ["advanced"] * 3

    def test_questions_with_letters_of_another_script_are_left_out(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        questions = quiz(3, 1)
        questions[4]["explanation"] = "The Жд rule."
        gemini.replies = [answer({"questions": questions})]
        send(client, "post", f"lessons/{lesson}/test/")
        saved = KnowledgeTest.objects.get().questions
        assert len(saved) == 8
        assert "Жд" not in json.dumps(saved, ensure_ascii=False)

    def test_a_test_that_loses_a_whole_level_is_not_saved(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        answers = [
            {"number": number, "working": "Worked out.", "correct": [1] if number > 3 else []}
            for number in range(1, 10)
        ]
        gemini.replies = [answer({"questions": quiz(3, 1)}), answer({"answers": answers})]
        test = send(client, "post", f"lessons/{lesson}/test/").json()
        body = client.get(f"/api/v1/tests/{test['id']}/").json()
        assert body["job"]["error_code"] == "invalid_output"
        assert KnowledgeTest.objects.get().questions == []

    def test_questions_are_translated_from_english(
        self, client: Client, lesson: int, gemini: GeminiStub
    ) -> None:
        Goal.objects.update(language=Language.HINDI)
        send(client, "post", f"lessons/{lesson}/test/")
        # Written, checked and translated.
        assert len(gemini.requests) == 3
        first, *others = KnowledgeTest.objects.get().questions
        assert first["topic"] == f"{HINDI}: Whole numbers, basic"
        assert {question["topic"] for question in others[:2]} == {first["topic"]}
        assert first["options"][first["correct"]] == f"{HINDI}: int"
        assert [first["level"], *(question["level"] for question in others)] == [
            level for level in ("basic", "medium", "advanced") for _ in range(3)
        ]

    def test_results_from_before_levels_still_open(self, client: Client, lesson: int) -> None:
        test = send(client, "post", f"lessons/{lesson}/test/").json()
        saved = KnowledgeTest.objects.get()
        new = ("level", "topic", "study", "notes")
        saved.questions = [
            {key: value for key, value in item.items() if key not in new}
            for item in saved.questions
        ]
        saved.save()
        url = f"tests/{test['id']}/answers/"
        result = send(client, "post", url, {"answers": [None] * 9}).json()["result"]
        assert result["levels"] == []
        assert [point["topic"] for point in result["weak_points"]] == ["Variables and types"]
        assert (result["weak_points"][0]["study"], result["has_notes_pdf"]) == ("", False)

    def test_the_final_test_is_compared_with_the_first(
        self, client: Client, path: dict[str, Any], gemini: GeminiStub
    ) -> None:
        def take(kind: str, answers: list[int | None]) -> dict[str, Any]:
            test = send(client, "post", f"paths/{path['id']}/tests/", {"kind": kind}).json()
            url = f"tests/{test['id']}/answers/"
            result: dict[str, Any] = send(client, "post", url, {"answers": answers}).json()
            return result

        assert take("start", [None] * 12)["starting_test"] is None
        final = take("final", [None] * 12)
        assert final["starting_test"]["correct_count"] == 0
        # The last request checked the answers.
        sent = json.loads(gemini.requests[-2]["contents"][0]["parts"][0]["text"])
        assert len(sent["already_asked"]) == 12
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
        # Written and checked once.
        assert len(gemini.requests) == 2

    @pytest.mark.parametrize(
        "problem", ["count", "level", "same options", "unknown lesson", "unknown note", "topics"]
    )
    def test_a_faulty_test_is_never_saved(
        self, client: Client, lesson: int, gemini: GeminiStub, problem: str
    ) -> None:
        questions = quiz(3, 1)
        if problem == "count":
            questions.pop()
        elif problem == "topics":
            for number, question in enumerate(questions):
                question["topic"] = f"Topic {number}"
        elif problem == "level":
            questions[0]["level"] = "advanced"
        elif problem == "unknown note":
            questions[0]["notes"] = [1]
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
        ("get", f"lessons/{lesson}/notes.pdf"),
        ("get", f"tests/{test}/"),
        ("get", f"tests/{test}/notes.pdf"),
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
