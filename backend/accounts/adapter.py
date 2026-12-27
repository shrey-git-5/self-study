from typing import Any

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.models import Login
from allauth.core import ratelimit
from allauth.headless.adapter import DefaultHeadlessAdapter
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.models import SocialLogin
from django.contrib.auth.base_user import AbstractBaseUser
from django.core.exceptions import ValidationError
from django.http import HttpRequest

from accounts.models import User


def may_issue_sign_in_code(request: HttpRequest, user: AbstractBaseUser) -> bool:
    """Enforce the cooldown and hourly cap on codes sent to one account.

    allauth limits guesses per code but not the number of codes. Without the cap, someone
    holding a leaked password could keep requesting codes and guessing.
    """
    key = str(user.pk)
    return all(
        ratelimit.consume(request, action=action, key=key)
        for action in ("login_code_cooldown", "login_code_issue")
    )


class AccountAdapter(DefaultAccountAdapter):  # type: ignore[misc]  # allauth is untyped
    def is_login_by_code_required(self, login: Login) -> bool:
        # allauth runs the login-code stage before email verification, and treats a new
        # sign-up as needing one. The verification code already proves control of the
        # address, so leave registration to that (mandatory) stage.
        if login.signup:
            return False
        required: bool = super().is_login_by_code_required(login)
        return required

    def authenticate(self, request: HttpRequest, **credentials: Any) -> AbstractBaseUser | None:
        user: AbstractBaseUser | None = super().authenticate(request, **credentials)
        if user and not may_issue_sign_in_code(request, user):
            raise ValidationError(
                "A code was sent to this account recently. Wait a minute, then sign in again.",
                code="code_recently_sent",
            )
        return user

    def login(self, request: HttpRequest, user: AbstractBaseUser) -> None:
        """Runs once every step is complete, so the last code was used and can't be resent."""
        super().login(request, user)
        ratelimit.clear(request, action="login_code_cooldown", key=str(user.pk))


class SocialAccountAdapter(DefaultSocialAccountAdapter):  # type: ignore[misc]
    def populate_user(
        self, request: HttpRequest, sociallogin: SocialLogin, data: dict[str, Any]
    ) -> User:
        user: User = super().populate_user(request, sociallogin, data)
        name = sociallogin.account.extra_data.get("name") or ""
        user.name = name[: User._meta.get_field("name").max_length]
        return user


class HeadlessAdapter(DefaultHeadlessAdapter):  # type: ignore[misc]
    def serialize_user(self, user: User) -> dict[str, Any]:
        """Tell the website whether to ask for the age confirmation. The API enforces it."""
        return {**super().serialize_user(user), "is_adult": user.is_adult}
