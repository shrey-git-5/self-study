import re
from collections.abc import Callable, Iterator
from threading import Thread
from typing import Any

import pytest
from allauth.account.models import EmailAddress
from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client
from django.utils import timezone
from google.genai.types import HttpRetryOptions
from pytest_django import Settings

from accounts.models import User
from config.celery import app as celery_app
from gemini_stub import GeminiStub

AUTH = "/_allauth/browser/v1/auth"
PASSWORD = "correct-horse-battery-staple"


@pytest.fixture(autouse=True)
def isolated_cache(settings: Settings) -> Iterator[None]:
    """Use a separate Redis database so tests never clear development data."""
    settings.CACHES = {
        "default": {**settings.CACHES["default"], "LOCATION": f"{settings.REDIS_URL}/15"}
    }
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def make_user(db: None) -> Callable[..., User]:
    def make(email: str = "learner@example.com", *, verified: bool = True, **fields: Any) -> User:
        user = User.objects.create_user(
            email, PASSWORD, **{"adult_confirmed_at": timezone.now(), **fields}
        )
        EmailAddress.objects.create(user=user, email=email, verified=verified, primary=True)
        return user

    return make


def post(client: Client, path: str, data: dict[str, Any] | None = None) -> Any:
    return client.post(f"{AUTH}/{path}", data or {}, content_type="application/json")


def pending_flow(response: Any) -> str | None:
    flows = response.json()["data"]["flows"]
    return next((flow["id"] for flow in flows if flow.get("is_pending")), None)


def latest_code() -> str:
    """The code from the last email, matched as a line of exactly six digits."""
    match = re.search(r"^\d{6}$", str(mail.outbox[-1].body), re.MULTILINE)
    assert match, mail.outbox[-1].body
    return match.group()


def wrong_code() -> str:
    return "000000" if latest_code() != "000000" else "111111"


def is_signed_in(client: Client) -> bool:
    return client.get("/api/v1/account/security-events/").status_code == 200


def session_cookie(client: Client) -> Any:
    return client.cookies[settings.SESSION_COOKIE_NAME]


@pytest.fixture
def gemini(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> Iterator[GeminiStub]:
    """Point the real Gemini SDK at a local stub and run jobs in the request."""
    server = GeminiStub()
    thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    monkeypatch.setenv("GOOGLE_GEMINI_BASE_URL", server.url)
    # The SDK waits several seconds between attempts.
    monkeypatch.setattr("ai.provider.GeminiProvider.RETRY", HttpRetryOptions(attempts=1))
    settings.AI_FALLBACK_MODEL = ""
    settings.GEMINI_API_KEY = "test-key"
    settings.YOUTUBE_API_KEY = "test-key"
    settings.YOUTUBE_API_URL = f"{server.url}/youtube/v3"
    celery_app.conf.task_always_eager = True
    yield server
    celery_app.conf.task_always_eager = False
    server.shutdown()
    thread.join()
    server.server_close()
