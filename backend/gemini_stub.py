"""A local stand-in for the HTTP APIs of Gemini and YouTube, for automated tests only.

It lets tests run the real SDK, including its retries and error handling, without a key.
The browser tests start it as a program; pytest runs it in a thread.
"""

import json
import secrets
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlsplit

PATH: dict[str, Any] = {
    "title": "Python for a first data project",
    "overview": "From running your first line of Python to summarising a real data file. "
    "Web development is left out.",
    "prerequisites": ["You can install software on your computer"],
    "objectives": ["Write short Python programs", "Summarise a CSV file"],
    "modules": [
        {
            "title": "Language basics",
            "level": "basic",
            "summary": "Values, conditions and loops, practised in small programs.",
            "objectives": ["Read and write simple programs"],
            "requires": [],
            "lessons": [
                {
                    "title": "Variables and types",
                    "kind": "lesson",
                    "description": "How Python stores numbers and text.",
                    "estimated_minutes": 60,
                    "video_query": "python variables and types for beginners",
                },
                {
                    "title": "A tip calculator",
                    "kind": "practice",
                    "description": "Write a program that splits a bill.",
                    "estimated_minutes": 45,
                    "video_query": "python tip calculator",
                },
            ],
        },
        {
            "title": "Working with files",
            "level": "medium",
            "summary": "Read data from a file and summarise what it contains.",
            "objectives": ["Load a CSV file"],
            "requires": [1],
            "lessons": [
                {
                    "title": "Summarise your own spending",
                    "kind": "project",
                    "description": "Load a bank export and total it by month.",
                    "estimated_minutes": 90,
                    "video_query": "python total a csv file by month",
                }
            ],
        },
        {
            "title": "Reusable programs",
            "level": "advanced",
            "summary": "Turn a script into something you can run every month.",
            "objectives": ["Write a program that others can run"],
            "requires": [2],
            "lessons": [
                {
                    "title": "Functions and tests",
                    "kind": "lesson",
                    "description": "Split a program into parts and check each one.",
                    "estimated_minutes": 45,
                    "video_query": "python functions and tests",
                }
            ],
        },
    ],
}


# Test data. These videos do not exist. Notes on a video are kept for everyone, so each run of the
# browser tests, which share a database, gets videos of its own.
ID_START = "testvideo" if __name__ != "__main__" else secrets.token_hex(5)[:9]
VIDEOS: list[dict[str, Any]] = [
    {
        "id": f"{ID_START}{number:02}",
        "snippet": {
            "title": title,
            "channelId": f"channel{number}",
            "channelTitle": "Test Channel",
            "description": "Made up for automated tests.",
            "publishedAt": "2026-05-04T10:00:00Z",
            "liveBroadcastContent": "none",
        },
        "contentDetails": {"duration": duration},
        "status": {"embeddable": embeddable},
        "statistics": {"viewCount": str(views)},
    }
    for number, (title, duration, embeddable, views) in enumerate(
        [
            ("Python variables in one lesson", "PT10M5S", True, 1_200),
            ("Types, step by step", "PT18M", True, 250_000),
            ("Cannot be embedded", "PT12M", False, 9_000_000),
            ("Too short to teach anything", "PT45S", True, 5_000),
            ("A whole course", "PT2H", True, 7_000_000),
        ],
        start=1,
    )
]


def answer(value: object) -> tuple[int, dict[str, Any]]:
    text = value if isinstance(value, str) else json.dumps(value)
    return 200, {
        "candidates": [
            {"content": {"role": "model", "parts": [{"text": text}]}, "finishReason": "STOP"}
        ],
        "usageMetadata": {
            "promptTokenCount": 1000,
            "candidatesTokenCount": 1800,
            "thoughtsTokenCount": 200,
            "totalTokenCount": 3000,
        },
    }


NOTES: dict[str, Any] = {
    "could_watch": True,
    "summary": "How Python names values, and which kinds of values there are.",
    "summary_parts": [
        {
            "heading": "Giving a value a name",
            "text": "The teacher writes x = 5 and explains that x is now a name for the number 5. "
            "Writing x = 6 later moves the name to another value.",
            "at": "0:30",
        },
        {
            "heading": "Asking for the type",
            "text": "Then type(x) is run, and Python answers int. The lesson ends with a text and "
            "a decimal number, which answer str and float.",
            "at": "3:00",
        },
    ],
    "key_points": [{"text": "A name can point to a new value later.", "at": "1:15"}],
    "sections": [
        {
            "heading": "Names and values",
            "points": [
                {"text": "x = 5 gives the name x to the number 5.", "at": "0:40", "source": "both"},
                {"text": "type(x) shows the kind of value.", "at": "3:02", "source": "shown"},
            ],
            "steps": ["Write a name", "Write an equals sign", "Write the value"],
        }
    ],
    "terms": [{"term": "type", "meaning": "The kind of a value.", "at": "3:02"}],
    "unclear": [],
}


# Stands for a translation, which must be mostly in the letters of its language.
HINDI = "यह वाक्य हिन्दी में अनुवाद किया हुआ है और काफ़ी लंबा है"


def quiz(per_level: int, lessons: int, has_notes: bool = False) -> list[dict[str, Any]]:
    return [
        {
            "level": level,
            "topic": f"Whole numbers, {level}",
            "prompt": f"Question {number}: what does type(5) return?",
            "options": ["int", "str", "float", "list"],
            "correct": 1,
            "explanation": "5 is a whole number, which Python calls int.",
            "study": "Go over what type() returns.",
            "lesson": (number - 1) % lessons + 1,
            "notes": [2] if has_notes else [],
        }
        for number, level in enumerate(
            [level for level in ("basic", "medium", "advanced") for _ in range(per_level)], start=1
        )
    ]


def failure(code: int) -> tuple[int, dict[str, Any]]:
    return code, {"error": {"code": code, "message": "stub", "status": "STUB"}}


class GeminiStub(ThreadingHTTPServer):
    """Replies with `replies` in turn, then with a valid path for ever."""

    def __init__(self, port: int = 0) -> None:
        super().__init__(("127.0.0.1", port), _Handler)
        self.replies: list[tuple[int, dict[str, Any]]] = []
        self.requests: list[dict[str, Any]] = []
        self.searches: list[str] = []
        self.youtube_error = ""

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_port}"


class _Handler(BaseHTTPRequestHandler):
    server: GeminiStub

    def do_GET(self) -> None:
        url = urlsplit(self.path)
        query = parse_qs(url.query)
        if url.path == "/youtube/v3/search":
            self.server.searches.append(query["q"][0])
            if self.server.youtube_error:
                error = {"errors": [{"reason": self.server.youtube_error}]}
                self._send(403, {"error": error})
                return
            self._send(200, {"items": [{"id": {"videoId": video["id"]}} for video in VIDEOS]})
        elif url.path == "/youtube/v3/channels":
            # The second channel hides its subscribers.
            self._send(
                200,
                {
                    "items": [
                        {
                            "id": channel,
                            "statistics": {"hiddenSubscriberCount": True}
                            if channel == "channel2"
                            else {"subscriberCount": "48000", "hiddenSubscriberCount": False},
                        }
                        for channel in query["id"][0].split(",")
                    ]
                },
            )
        elif url.path == "/youtube/v3/videos":
            ids = query["id"][0].split(",")
            self._send(200, {"items": [video for video in VIDEOS if video["id"] in ids]})
        else:
            self._send(200, {})

    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.requests.append(body)
        self._send(*(self.server.replies.pop(0) if self.server.replies else self._default(body)))

    def _default(self, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        # A correction may follow the learner's JSON.
        text = next(part["text"] for part in body["contents"][0]["parts"] if "text" in part)
        asked, _ = json.JSONDecoder().raw_decode(text)
        if "candidates" in asked:
            videos = [
                {"id": video["id"], "fit": "teaches", "why": "It covers the whole lesson."}
                for video in reversed(asked["candidates"])
            ]
            return answer({"videos": videos})
        if "video_length" in asked:
            return answer(NOTES)
        if "translate_to" in asked:
            lines = [
                {"number": line["number"], "text": f"{HINDI}: {line['text']}"}
                for line in asked["lines"]
            ]
            return answer({"lines": lines})
        if "question" in asked:
            has_notes = asked["video_notes"] is not None
            return answer(
                {
                    "answer": f"About your question: {asked['question']}",
                    "from_video": has_notes,
                    "times": ["1:15"] if has_notes else [],
                }
            )
        if "questions_to_check" in asked:
            # The first option is right in all of `quiz`.
            answers = [
                {"number": question["number"], "working": "A whole number.", "correct": [1]}
                for question in asked["questions_to_check"]
            ]
            return answer({"answers": answers})
        if "questions_per_level" in asked:
            count = asked["questions_per_level"]
            has_notes = asked["notes"] is not None
            return answer({"questions": quiz(count, len(asked["lessons"]), has_notes)})
        if "nonsense" in asked["topic"]:
            return answer({"path": None})
        return answer({"path": PATH})

    def _send(self, status: int, body: dict[str, Any]) -> None:
        payload = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format: str, *args: object) -> None:
        pass


if __name__ == "__main__":
    # Searches are remembered for a day, so these must be new as well.
    PATH["modules"][0]["lessons"][0]["video_query"] += f" {ID_START}"
    GeminiStub(int(sys.argv[1])).serve_forever()
