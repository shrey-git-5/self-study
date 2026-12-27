"""The authentication API: only the django-allauth endpoints this product uses.

allauth.headless.urls would also mount phone numbers, token exchange, secondary addresses
and more. Each is another way in to review, so they are left out rather than blocked.
Paths match allauth's published API.
"""

from allauth.headless.account import views as account
from allauth.headless.base import views as base
from allauth.headless.constants import Client
from allauth.headless.socialaccount import views as social
from allauth.headless.usersessions import views as sessions
from django.urls import URLPattern, path

from accounts.views import (
    View,
    limit_code_attempts,
    limit_sign_in_code_resend,
    renew_verification_code,
)


def browser(view: type[base.APIView]) -> View:
    api_view: View = view.as_api_view(client=Client.BROWSER)
    return api_view


urlpatterns: list[URLPattern] = [
    path("config", browser(base.ConfigView)),
    path("auth/session", browser(account.SessionView)),
    path("auth/sessions", browser(sessions.SessionsView)),
    path("auth/signup", browser(account.SignupView)),
    path("auth/email/verify", limit_code_attempts(browser(account.VerifyEmailView))),
    path(
        "auth/email/verify/resend",
        renew_verification_code(browser(account.ResendEmailVerificationCodeView)),
    ),
    path("auth/login", browser(account.LoginView)),
    path("auth/code/confirm", limit_code_attempts(browser(account.ConfirmLoginCodeView))),
    path("auth/code/resend", limit_sign_in_code_resend(browser(account.ResendLoginCodeView))),
    path("auth/password/request", browser(account.RequestPasswordResetView)),
    path("auth/password/reset", browser(account.ResetPasswordView)),
    path("auth/provider/redirect", browser(social.RedirectToProviderView)),
    path("account/providers", browser(social.ManageProvidersView)),
]
