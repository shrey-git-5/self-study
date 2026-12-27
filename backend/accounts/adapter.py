from typing import Any

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.models import Login
from allauth.core import ratelimit
from django.contrib.auth.base_user import AbstractBaseUser
from django.http import HttpRequest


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
        """Cap how many login codes one account can be sent.

        allauth limits guesses per code but not the number of codes. Without this cap,
        someone holding a leaked password could keep requesting codes and guessing.
        """
        user: AbstractBaseUser | None = super().authenticate(request, **credentials)
        if user and not ratelimit.consume(request, action="login_code_issue", key=str(user.pk)):
            raise self.validation_error("too_many_login_attempts")
        return user
