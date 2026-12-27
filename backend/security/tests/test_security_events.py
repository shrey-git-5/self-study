from collections.abc import Callable
from datetime import timedelta

import pytest
from django.contrib.sessions.models import Session
from django.test import Client
from django.utils import timezone

from accounts.models import User
from conftest import PASSWORD, latest_code, post, wrong_code
from security.models import SecurityEvent
from security.tasks import clear_expired_sessions, purge_old_security_events

pytestmark = pytest.mark.django_db
URL = "/api/v1/account/security-events/"
Kind = SecurityEvent.Kind


def kinds(user: User | None) -> list[str]:
    return list(
        SecurityEvent.objects.filter(user=user).order_by("id").values_list("kind", flat=True)
    )


def test_sign_in_activity_is_recorded(client: Client, make_user: Callable[..., User]) -> None:
    user = make_user()
    credentials = {"email": user.email, "password": PASSWORD}
    post(client, "login", {**credentials, "password": "wrong"})
    post(client, "login", credentials)
    post(client, "code/confirm", {"code": wrong_code()})
    assert Kind.SIGNED_IN not in kinds(user), "the password step alone is not a sign-in"
    post(client, "code/confirm", {"code": latest_code()})
    client.delete("/_allauth/browser/v1/auth/session")
    assert kinds(user) == [
        Kind.PASSWORD_REJECTED,
        Kind.CODE_REJECTED,
        Kind.SIGNED_IN,
        Kind.SIGNED_OUT,
    ]


def test_registration_is_recorded(client: Client) -> None:
    post(
        client,
        "signup",
        {"name": "Asha", "email": "new@example.com", "password": PASSWORD, "is_adult": True},
    )
    post(client, "email/verify", {"key": latest_code()})
    assert kinds(User.objects.get()) == [Kind.SIGNED_UP, Kind.EMAIL_VERIFIED, Kind.SIGNED_IN]


def test_unknown_address_is_recorded_without_storing_it(client: Client) -> None:
    post(client, "login", {"email": "nobody@example.com", "password": "x"})
    assert kinds(None) == [Kind.PASSWORD_REJECTED]


def test_forwarded_header_cannot_forge_the_recorded_address(client: Client) -> None:
    client.post(
        "/_allauth/browser/v1/auth/login",
        {"email": "nobody@example.com", "password": "x"},
        content_type="application/json",
        headers={"X-Forwarded-For": "198.51.100.1", "User-Agent": "x" * 500},
    )
    event = SecurityEvent.objects.get()
    assert event.ip_address == "127.0.0.1"
    assert len(event.user_agent) == 200


def test_list_requires_authentication(client: Client) -> None:
    assert client.get(URL).status_code == 403


def test_list_is_paginated_and_excludes_other_people(
    client: Client,
    make_user: Callable[..., User],
    django_assert_max_num_queries: Callable[..., object],
) -> None:
    user = make_user()
    other = make_user("other@example.com")
    client.force_login(user)
    SecurityEvent.objects.all().delete()
    SecurityEvent.objects.bulk_create(
        [SecurityEvent(user=user, kind=Kind.SIGNED_IN) for _ in range(25)]
        + [SecurityEvent(user=other, kind=Kind.SIGNED_IN) for _ in range(5)]
    )
    with django_assert_max_num_queries(4):  # type: ignore[attr-defined]
        body = client.get(URL).json()
    assert body["count"] == 25
    assert len(body["results"]) == 20
    own = set(SecurityEvent.objects.filter(user=user).values_list("id", flat=True))
    assert {event["id"] for event in body["results"]} <= own


def test_old_events_are_purged() -> None:
    old, recent = SecurityEvent.objects.bulk_create(
        [SecurityEvent(kind=Kind.SIGNED_IN), SecurityEvent(kind=Kind.SIGNED_IN)]
    )
    SecurityEvent.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=181))
    assert purge_old_security_events() == 1
    assert SecurityEvent.objects.get() == recent


def test_expired_sessions_are_cleared() -> None:
    now = timezone.now()
    Session.objects.create(session_key="old", session_data="", expire_date=now - timedelta(days=1))
    Session.objects.create(session_key="new", session_data="", expire_date=now + timedelta(days=1))
    clear_expired_sessions()
    assert list(Session.objects.values_list("session_key", flat=True)) == ["new"]


def test_health(client: Client) -> None:
    assert client.get("/api/v1/health/").json() == {"status": "ok"}
