from typing import Any

from allauth.account.adapter import get_adapter
from allauth.account.signals import (
    email_confirmed,
    email_verification_code_rejected,
    login_code_rejected,
    password_reset,
    user_logged_in,
    user_signed_up,
)
from allauth.socialaccount.signals import social_account_added, social_account_removed
from django.contrib.auth import get_user_model
from django.contrib.auth.signals import user_logged_out, user_login_failed
from django.dispatch import receiver
from django.http import HttpRequest

from accounts.models import User
from security.models import SecurityEvent

Kind = SecurityEvent.Kind


def record(request: HttpRequest | None, user: User | None, kind: SecurityEvent.Kind) -> None:
    max_length = SecurityEvent._meta.get_field("user_agent").max_length
    SecurityEvent.objects.create(
        user=user,
        kind=kind,
        # allauth's resolver honours TRUSTED_PROXY_COUNT, so a client cannot forge this.
        ip_address=get_adapter().get_client_ip(request) if request else None,
        user_agent=request.headers.get("User-Agent", "")[:max_length] if request else "",
    )


@receiver(user_signed_up)
def on_signed_up(request: HttpRequest, user: User, **kwargs: Any) -> None:
    record(request, user, Kind.SIGNED_UP)


@receiver(email_confirmed)
def on_email_confirmed(request: HttpRequest, email_address: Any, **kwargs: Any) -> None:
    record(request, email_address.user, Kind.EMAIL_VERIFIED)


@receiver(user_logged_in)
def on_signed_in(request: HttpRequest, user: User, **kwargs: Any) -> None:
    record(request, user, Kind.SIGNED_IN)


@receiver(user_logged_out)
def on_signed_out(request: HttpRequest, user: User | None, **kwargs: Any) -> None:
    if user:
        record(request, user, Kind.SIGNED_OUT)


@receiver(user_login_failed)
def on_password_rejected(
    credentials: dict[str, Any], request: HttpRequest | None = None, **kwargs: Any
) -> None:
    email = credentials.get("email") or ""
    user = get_user_model().objects.filter(email__iexact=email).first() if email else None
    record(request, user, Kind.PASSWORD_REJECTED)


@receiver([login_code_rejected, email_verification_code_rejected])
def on_code_rejected(request: HttpRequest, user: User, **kwargs: Any) -> None:
    record(request, user, Kind.CODE_REJECTED)


@receiver(password_reset)
def on_password_reset(request: HttpRequest, user: User, **kwargs: Any) -> None:
    record(request, user, Kind.PASSWORD_RESET)


@receiver(social_account_added)
def on_provider_connected(request: HttpRequest, sociallogin: Any, **kwargs: Any) -> None:
    record(request, sociallogin.user, Kind.PROVIDER_CONNECTED)


@receiver(social_account_removed)
def on_provider_disconnected(request: HttpRequest, socialaccount: Any, **kwargs: Any) -> None:
    record(request, socialaccount.user, Kind.PROVIDER_DISCONNECTED)
