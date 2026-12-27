from collections.abc import Callable
from datetime import timedelta
from urllib.parse import urlsplit

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import Client
from django.utils import timezone

from accounts.models import User
from conftest import (
    PASSWORD,
    is_signed_in,
    latest_code,
    pending_flow,
    post,
    session_cookie,
    wrong_code,
)

pytestmark = pytest.mark.django_db
CREDENTIALS = {"email": "learner@example.com", "password": PASSWORD}


class TestRegistration:
    def test_verification_code_is_required_and_is_the_only_code_sent(self, client: Client) -> None:
        response = post(client, "signup", CREDENTIALS)

        assert response.status_code == 401
        assert pending_flow(response) == "verify_email"
        assert len(mail.outbox) == 1
        assert not is_signed_in(client)

        assert post(client, "email/verify", {"key": latest_code()}).status_code == 200
        assert is_signed_in(client)
        assert len(mail.outbox) == 1

    def test_third_wrong_code_ends_the_attempt(self, client: Client) -> None:
        post(client, "signup", CREDENTIALS)
        code = latest_code()
        for _ in range(3):
            assert post(client, "email/verify", {"key": wrong_code()}).status_code == 400
        assert post(client, "email/verify", {"key": code}).status_code == 409
        assert not is_signed_in(client)

    def test_resend_waits_ten_seconds_and_replaces_the_code(self, client: Client) -> None:
        post(client, "signup", CREDENTIALS)
        assert post(client, "email/verify/resend").status_code == 429
        assert len(mail.outbox) == 1
        cache.clear()

        assert post(client, "email/verify/resend").status_code == 200
        assert len(mail.outbox) == 2
        assert post(client, "email/verify", {"key": latest_code()}).status_code == 200

    @pytest.mark.parametrize("password", ["short", "123456789012345", "learner@example.com"])
    def test_weak_password_is_rejected(self, client: Client, password: str) -> None:
        response = post(client, "signup", {**CREDENTIALS, "password": password})
        assert response.status_code == 400
        assert not User.objects.exists()

    def test_existing_address_is_not_revealed(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        fresh = post(Client(), "signup", {**CREDENTIALS, "email": "new@example.com"})
        make_user()
        existing = post(client, "signup", {**CREDENTIALS, "email": "LEARNER@example.com"})

        assert existing.status_code == fresh.status_code
        assert existing.json() == fresh.json()
        assert "already exists" in str(mail.outbox[-1].body)
        assert get_user_model().objects.count() == 2

    def test_unverified_account_still_needs_a_code_to_sign_in(self, client: Client) -> None:
        post(Client(), "signup", CREDENTIALS)
        # Verification emails to one address must be at least 10 seconds apart.
        assert post(client, "login", CREDENTIALS).status_code == 400
        cache.clear()

        response = post(client, "login", CREDENTIALS)
        assert pending_flow(response) == "login_by_code"
        assert not is_signed_in(client)
        post(client, "code/confirm", {"code": latest_code()})
        assert is_signed_in(client)


class TestSignIn:
    @pytest.fixture(autouse=True)
    def user(self, make_user: Callable[..., User]) -> User:
        return make_user()

    def test_password_alone_does_not_sign_in(self, client: Client) -> None:
        response = post(client, "login", CREDENTIALS)
        assert response.status_code == 401
        assert pending_flow(response) == "login_by_code"
        assert not is_signed_in(client)

        assert post(client, "code/confirm", {"code": latest_code()}).status_code == 200
        assert is_signed_in(client)

    def test_wrong_password_sends_no_code(self, client: Client) -> None:
        response = post(client, "login", {**CREDENTIALS, "password": "not-the-password"})
        assert response.status_code == 400
        assert mail.outbox == []

    def test_unknown_address_gets_the_same_answer_as_a_wrong_password(self, client: Client) -> None:
        wrong = post(client, "login", {**CREDENTIALS, "password": "not-the-password"})
        unknown = post(client, "login", {**CREDENTIALS, "email": "nobody@example.com"})
        assert (unknown.status_code, unknown.json()) == (wrong.status_code, wrong.json())

    def test_code_cannot_be_used_from_another_browser(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        assert post(Client(), "code/confirm", {"code": latest_code()}).status_code == 409

    def test_code_cannot_be_used_twice(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        code = latest_code()
        post(client, "code/confirm", {"code": code})
        client.delete("/_allauth/browser/v1/auth/session")
        assert post(client, "code/confirm", {"code": code}).status_code == 409

    def test_third_wrong_code_ends_the_attempt(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        code = latest_code()
        for _ in range(3):
            assert post(client, "code/confirm", {"code": wrong_code()}).status_code == 400
        assert post(client, "code/confirm", {"code": code}).status_code == 409

    def test_expired_code_is_rejected(
        self, client: Client, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        post(client, "login", CREDENTIALS)
        later = (timezone.now() + timedelta(minutes=11)).timestamp()
        monkeypatch.setattr(
            "allauth.account.internal.flows.code_verification.time.time", lambda: later
        )
        assert post(client, "code/confirm", {"code": latest_code()}).status_code == 409

    def test_resend_is_limited_and_replaces_the_code(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        assert post(client, "code/resend").status_code == 200
        assert post(client, "code/resend").status_code == 200
        assert post(client, "code/resend").status_code == 409
        assert len(mail.outbox) == 3
        assert post(client, "code/confirm", {"code": latest_code()}).status_code == 200

    def test_codes_per_account_are_capped(self) -> None:
        # Different browsers and IP addresses, one stolen password.
        for index in range(10):
            attacker = Client(REMOTE_ADDR=f"203.0.113.{index}")
            assert post(attacker, "login", CREDENTIALS).status_code == 401
        response = post(Client(REMOTE_ADDR="203.0.113.99"), "login", CREDENTIALS)
        assert response.status_code == 400
        assert response.json()["errors"][0]["code"] == "too_many_login_attempts"
        assert len(mail.outbox) == 10

    def test_code_submissions_per_session_are_capped(self, client: Client) -> None:
        statuses = []
        for _ in range(4):
            post(client, "login", CREDENTIALS)
            statuses += [
                post(client, "code/confirm", {"code": wrong_code()}).status_code for _ in range(3)
            ]
        assert statuses[:10] == [400] * 10
        assert statuses[10:] == [429] * 2

    def test_repeated_wrong_passwords_lock_the_address(self, client: Client) -> None:
        for _ in range(5):
            post(client, "login", {**CREDENTIALS, "password": "not-the-password"})
        response = post(client, "login", CREDENTIALS)
        assert response.json()["errors"][0]["code"] == "too_many_login_attempts"

    def test_deactivated_user_cannot_sign_in(self, client: Client, user: User) -> None:
        user.is_active = False
        user.save()
        post(client, "login", CREDENTIALS)
        assert not is_signed_in(client)


class TestSessions:
    @pytest.fixture(autouse=True)
    def user(self, make_user: Callable[..., User]) -> User:
        return make_user()

    def sign_in(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        assert post(client, "code/confirm", {"code": latest_code()}).status_code == 200

    def test_session_cookie_is_http_only_and_rotates_at_sign_in(self, client: Client) -> None:
        post(client, "login", CREDENTIALS)
        before = session_cookie(client).value
        post(client, "code/confirm", {"code": latest_code()})
        cookie = session_cookie(client)
        assert cookie.value != before
        assert cookie["httponly"]
        assert cookie["samesite"] == "Lax"

    def test_sign_out_ends_the_session_on_the_server(self, client: Client) -> None:
        self.sign_in(client)
        stolen = Client()
        stolen.cookies["sessionid"] = session_cookie(client).value
        assert is_signed_in(stolen)
        assert client.delete("/_allauth/browser/v1/auth/session").status_code == 401
        assert not is_signed_in(stolen)

    def test_another_session_can_be_ended(self, client: Client) -> None:
        other = Client()
        self.sign_in(other)
        self.sign_in(client)
        sessions = client.get("/_allauth/browser/v1/auth/sessions").json()["data"]
        other_id = next(s["id"] for s in sessions if not s["is_current"])
        client.delete(
            "/_allauth/browser/v1/auth/sessions",
            {"sessions": [other_id]},
            content_type="application/json",
        )
        assert is_signed_in(client)
        assert not is_signed_in(other)

    def test_another_users_session_cannot_be_ended(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        self.sign_in(client)
        session_id = client.get("/_allauth/browser/v1/auth/sessions").json()["data"][0]["id"]
        attacker = Client()
        attacker.force_login(make_user("attacker@example.com"))
        response = attacker.delete(
            "/_allauth/browser/v1/auth/sessions",
            {"sessions": [session_id]},
            content_type="application/json",
        )
        assert response.status_code == 400
        assert is_signed_in(client)

    def test_state_changing_requests_need_a_csrf_token(self) -> None:
        strict = Client(enforce_csrf_checks=True)
        for path in ("login", "signup", "code/confirm", "code/resend", "email/verify"):
            assert post(strict, path, CREDENTIALS).status_code == 403


class TestPasswordRecovery:
    def request_link(self, client: Client) -> str:
        assert post(client, "password/request", {"email": CREDENTIALS["email"]}).status_code == 200
        url = next(w for w in str(mail.outbox[-1].body).split() if w.startswith("http"))
        parts = urlsplit(url)
        assert parts.path == "/reset-password"
        # The key is in the fragment, which browsers never send to a server.
        assert parts.query == ""
        return parts.fragment

    def test_reset_changes_password_and_ends_existing_sessions(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        signed_in = Client()
        signed_in.force_login(make_user())
        key = self.request_link(client)
        new = {"key": key, "password": "a-completely-different-one"}

        response = post(client, "password/reset", new)

        assert response.status_code == 401, "a reset must not sign the person in"
        assert not is_signed_in(signed_in)
        assert post(client, "password/reset", new).status_code == 400, "links are single use"
        response = post(client, "login", {**CREDENTIALS, "password": new["password"]})
        assert pending_flow(response) == "login_by_code"

    def test_unknown_address_is_not_revealed(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        make_user()
        known = post(client, "password/request", {"email": CREDENTIALS["email"]})
        unknown = post(client, "password/request", {"email": "nobody@example.com"})
        assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())

    def test_requests_per_address_are_capped(self, client: Client) -> None:
        codes = [
            post(client, "password/request", {"email": "learner@example.com"}).status_code
            for _ in range(6)
        ]
        assert codes == [200] * 5 + [429]
