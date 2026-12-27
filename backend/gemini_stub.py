"""A local stand-in for Gemini's HTTP API, for automated tests only.

It lets tests run the real SDK, including its retries and error handling, without a key.
The browser tests start it as a program; pytest runs it in a thread.
"""

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

PATH: dict[str, Any] = {
    "title": "Python for a first data project",
    "overview": "From running your first line of Python to summarising a real data file. "
    "Web development is left out.",
    "prerequisites": ["You can install software on your computer"],
    "objectives": ["Write short Python programs", "Summarise a CSV file"],
    "modules": [
        {
            "title": "Language basics",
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
                    "video_query": "",
                },
            ],
        },
        {
            "title": "Working with files",
            "summary": "Read data from a file and summarise what it contains.",
            "objectives": ["Load a CSV file"],
            "requires": [1],
            "lessons": [
                {
                    "title": "Summarise your own spending",
                    "kind": "project",
                    "description": "Load a bank export and total it by month.",
                    "estimated_minutes": 90,
                    "video_query": "",
                }
            ],
        },
    ],
}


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


def failure(code: int) -> tuple[int, dict[str, Any]]:
    return code, {"error": {"code": code, "message": "stub", "status": "STUB"}}


class GeminiStub(ThreadingHTTPServer):
    """Replies with `replies` in turn, then with a valid path for ever."""

    def __init__(self, port: int = 0) -> None:
        super().__init__(("127.0.0.1", port), _Handler)
        self.replies: list[tuple[int, dict[str, Any]]] = []
        self.requests: list[dict[str, Any]] = []

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_port}"


class _Handler(BaseHTTPRequestHandler):
    server: GeminiStub

    def do_GET(self) -> None:
        self._send(200, {})

    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.requests.append(body)
        self._send(*(self.server.replies.pop(0) if self.server.replies else self._default(body)))

    def _default(self, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        # A correction may follow the learner's JSON.
        text = body["contents"][0]["parts"][0]["text"]
        learner, _ = json.JSONDecoder().raw_decode(text)
        if "nonsense" in learner["topic"]:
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
    GeminiStub(int(sys.argv[1])).serve_forever()
