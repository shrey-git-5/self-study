import importlib
from collections.abc import Callable, Iterator

import pytest
from django.contrib import admin
from django.db import IntegrityError
from django.test import Client
from django.urls import clear_url_caches
from pytest_django import Settings

import config.urls
from accounts.models import User
from conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_email_is_unique_regardless_of_case(make_user: Callable[..., User]) -> None:
    make_user("learner@example.com")
    with pytest.raises(IntegrityError):
        User.objects.bulk_create([User(email="Learner@Example.com")])


def test_password_is_hashed_with_argon2(make_user: Callable[..., User]) -> None:
    assert make_user().password.startswith("argon2")


class TestAdmin:
    @pytest.fixture
    def admin_enabled(self, settings: Settings) -> Iterator[None]:
        original = admin.site.login
        settings.ADMIN_ENABLED = True
        importlib.reload(config.urls)
        clear_url_caches()
        yield
        admin.site.login = original  # type: ignore[method-assign]
        settings.ADMIN_ENABLED = False
        importlib.reload(config.urls)
        clear_url_caches()

    @pytest.mark.usefixtures("admin_enabled")
    def test_admin_login_form_is_replaced_by_the_full_sign_in(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        make_user("staff@example.com", is_staff=True, is_superuser=True)
        credentials = {"username": "staff@example.com", "password": PASSWORD}
        response = client.post("/admin/login/", credentials)
        assert response.status_code == 302
        assert "/sign-in" in response["Location"]
        assert client.get("/admin/").status_code == 302

    @pytest.mark.usefixtures("admin_enabled")
    def test_only_staff_can_open_admin(
        self, client: Client, make_user: Callable[..., User]
    ) -> None:
        client.force_login(make_user("learner@example.com"))
        assert client.get("/admin/", follow=True).status_code == 403
        client.force_login(make_user("staff@example.com", is_staff=True, is_superuser=True))
        for path in ("", "accounts/user/", "accounts/user/add/", "security/securityevent/"):
            assert client.get(f"/admin/{path}").status_code == 200

    def test_admin_is_not_mounted_by_default(self, client: Client, settings: Settings) -> None:
        settings.ADMIN_ENABLED = False
        importlib.reload(config.urls)
        clear_url_caches()
        assert client.get("/admin/").status_code == 404
