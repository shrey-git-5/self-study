import re
from collections.abc import Callable, Iterator
from typing import Any

import pytest
from allauth.account.models import EmailAddress
from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.test import Client
from pytest_django import Settings

from accounts.models import User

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
        user = User.objects.create_user(email, PASSWORD, **fields)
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
