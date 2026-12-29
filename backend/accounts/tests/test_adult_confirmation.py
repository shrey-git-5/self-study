from collections.abc import Callable
from typing import Any

import pytest
from django.test import Client
from django.urls import get_resolver
from rest_framework.permissions import IsAuthenticated

from accounts.models import User
from accounts.permissions import IsAdult
from conftest import PASSWORD, post

pytestmark = pytest.mark.django_db
CONFIRM = "/api/v1/account/adult-confirmation/"


@pytest.mark.parametrize("answer", [{}, {"is_adult": False}])
def test_no_account_is_created_without_the_confirmation(
    client: Client, answer: dict[str, bool]
) -> None:
    details = {"email": "learner@example.com", "password": PASSWORD, "name": "Asha", **answer}
    [error] = post(client, "signup", details).json()["errors"]
    assert error["param"] == "is_adult"
    assert "18" in error["message"]
    assert not User.objects.exists()


def test_registration_records_the_confirmation(client: Client) -> None:
    details = {"email": "learner@example.com", "password": PASSWORD, "name": "A", "is_adult": True}
    post(client, "signup", details)
    assert User.objects.get().adult_confirmed_at


def test_study_and_ai_stay_closed_until_confirmed(
    client: Client, make_user: Callable[..., User]
) -> None:
    user = make_user(adult_confirmed_at=None)
    client.force_login(user)
    session = client.get("/_allauth/browser/v1/auth/session").json()
    assert session["data"]["user"]["is_adult"] is False
    goal = {"statement": "Calculus", "level": "new"}
    for response in (
        client.get("/api/v1/account/onboarding/"),
        client.post("/api/v1/goals/", goal, content_type="application/json"),
    ):
        assert response.status_code == 403
        assert "18 or older" in response.json()["detail"]
    assert client.get("/api/v1/account/profile/").status_code == 200

    assert client.post(CONFIRM).status_code == 204
    user.refresh_from_db()
    first = user.adult_confirmed_at
    assert client.post(CONFIRM).status_code == 204
    user.refresh_from_db()
    assert first and user.adult_confirmed_at == first
    created = client.post("/api/v1/goals/", goal, content_type="application/json")
    assert created.status_code == 201


def test_signing_in_is_required_to_confirm(client: Client) -> None:
    assert client.post(CONFIRM).status_code == 403


def test_only_account_endpoints_are_open_without_the_confirmation() -> None:
    """A new endpoint is closed unless someone decides otherwise here."""
    permissions = {}

    def visit(patterns: Any) -> None:
        for pattern in patterns:
            if hasattr(pattern, "url_patterns"):
                visit(pattern.url_patterns)
            elif view := getattr(pattern.callback, "cls", None):
                permissions[pattern.name] = list(view.permission_classes)

    visit(get_resolver().url_patterns)
    open_endpoints = {name: rule for name, rule in permissions.items() if rule != [IsAdult]}
    open_endpoints.pop("health")
    open_endpoints.pop("schema", None)
    assert open_endpoints == {
        "profile": [IsAuthenticated],
        "adult-confirmation": [IsAuthenticated],
        "security-events": [IsAuthenticated],
    }
