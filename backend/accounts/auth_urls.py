"""Routes that take precedence over the same paths in allauth.headless.urls."""

from allauth.headless.account.views import (
    ConfirmLoginCodeView,
    ResendLoginCodeView,
    VerifyEmailView,
)
from allauth.headless.constants import Client
from django.urls import path

from accounts.views import limit_code_attempts

urlpatterns = [
    path(
        "browser/v1/auth/code/confirm",
        limit_code_attempts(ConfirmLoginCodeView.as_api_view(client=Client.BROWSER)),
    ),
    path(
        "browser/v1/auth/email/verify",
        limit_code_attempts(VerifyEmailView.as_api_view(client=Client.BROWSER)),
    ),
    # allauth only mounts this together with password-less sign-in, which is disabled.
    path(
        "browser/v1/auth/code/resend",
        ResendLoginCodeView.as_api_view(client=Client.BROWSER),
    ),
]
