from collections.abc import Callable
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from allauth.socialaccount.models import SocialAccount
from django.core import mail
from django.test import Client
from pytest_django import Settings

from accounts.models import User
from conftest import is_signed_in

pytestmark = pytest.mark.django_db
REDIRECT = "/_allauth/browser/v1/auth/provider/redirect"
CALLBACK = "/accounts/google/login/callback/"


@pytest.fixture
def google(settings: Settings) -> None:
    provider = settings.SOCIALACCOUNT_PROVIDERS["google"]
    settings.SOCIALACCOUNT_PROVIDERS = {
        "google": {**provider, "APPS": [{"client_id": "test-id", "secret": "test", "key": ""}]}
    }


def start(client: Client, process: str = "login", callback: str = "/auth/callback") -> Any:
    return client.post(
        REDIRECT, {"provider": "google", "process": process, "callback_url": callback}
    )


def finish(
    client: Client,
    monkeypatch: pytest.MonkeyPatch,
    email: str,
    *,
    verified: bool = True,
    process: str = "login",
) -> Any:
    """Run the real flow with only the two HTTP calls to Google replaced."""
    base = "allauth.socialaccount.providers"
    monkeypatch.setattr(
        f"{base}.oauth2.client.OAuth2Client.get_access_token",
        lambda *args, **kwargs: {"access_token": "token", "id_token": "id"},
    )
    monkeypatch.setattr(
        f"{base}.google.views._verify_and_decode",
        lambda *args, **kwargs: {
            "sub": f"google-{email}",
            "email": email,
            "email_verified": verified,
            "name": "Asha Verma",
        },
    )
    query = parse_qs(urlsplit(start(client, process)["Location"]).query)
    return client.get(CALLBACK, {"code": "code", "state": query["state"][0]})


def test_provider_is_absent_until_configured(client: Client, settings: Settings) -> None:
    provider = settings.SOCIALACCOUNT_PROVIDERS["google"]
    settings.SOCIALACCOUNT_PROVIDERS = {"google": {**provider, "APPS": []}}
    config = client.get("/_allauth/browser/v1/config").json()["data"]
    assert config["socialaccount"]["providers"] == []


@pytest.mark.usefixtures("google")
class TestGoogle:
    def test_redirect_uses_pkce_and_minimal_scope(self, client: Client) -> None:
        url = urlsplit(start(client)["Location"])
        query = parse_qs(url.query)
        assert url.hostname == "accounts.google.com"
        assert query["code_challenge_method"] == ["S256"]
        assert set(query["scope"][0].split()) == {"openid", "email", "profile"}
        assert query["state"]

    def test_foreign_callback_url_is_refused(self, client: Client) -> None:
        response = start(client, callback="https://evil.example/")
        assert "accounts.google.com" not in response.get("Location", "")
        assert "evil.example" not in response.get("Location", "")

    def test_new_person_is_signed_in_without_an_emailed_code(
        self, client: Client, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        finish(client, monkeypatch, "new@example.com")
        assert is_signed_in(client)
        assert mail.outbox == []
        user = User.objects.get()
        assert not user.has_usable_password()
        assert user.name == "Asha Verma"

    def test_forged_state_is_refused(self, client: Client) -> None:
        client.get(CALLBACK, {"code": "code", "state": "forged"})
        assert not is_signed_in(client)

    def test_unverified_google_address_must_be_verified(
        self, client: Client, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        finish(client, monkeypatch, "new@example.com", verified=False)
        assert not is_signed_in(client)

    def test_google_cannot_take_over_a_password_account(
        self,
        client: Client,
        monkeypatch: pytest.MonkeyPatch,
        make_user: Callable[..., User],
    ) -> None:
        make_user("learner@example.com")
        finish(client, monkeypatch, "learner@example.com")
        assert not is_signed_in(client)
        assert User.objects.count() == 1

    def test_signed_in_person_can_connect_google(
        self,
        client: Client,
        monkeypatch: pytest.MonkeyPatch,
        make_user: Callable[..., User],
    ) -> None:
        user = make_user("learner@example.com")
        client.force_login(user)
        finish(client, monkeypatch, "learner@example.com", process="connect")
        assert SocialAccount.objects.filter(user=user).count() == 1

        other = Client()
        finish(other, monkeypatch, "learner@example.com")
        assert is_signed_in(other)
