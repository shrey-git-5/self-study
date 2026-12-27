from typing import ClassVar

from django.conf import settings
from django.db import models


class SecurityEvent(models.Model):
    """Append-only record of authentication activity."""

    class Kind(models.TextChoices):
        SIGNED_UP = "signed_up", "Account created"
        EMAIL_VERIFIED = "email_verified", "Email address verified"
        SIGNED_IN = "signed_in", "Signed in"
        SIGNED_OUT = "signed_out", "Signed out"
        PASSWORD_REJECTED = "password_rejected", "Incorrect password"
        CODE_REJECTED = "code_rejected", "Incorrect code"
        PASSWORD_RESET = "password_reset", "Password reset"
        PROVIDER_CONNECTED = "provider_connected", "Google account connected"
        PROVIDER_DISCONNECTED = "provider_disconnected", "Google account disconnected"

    # Null when a password was tried against an address with no account. The address itself
    # is not stored: people type passwords into the wrong field.
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="security_events",
    )
    kind = models.CharField(max_length=32, choices=Kind)
    ip_address = models.GenericIPAddressField(null=True)
    user_agent = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering: ClassVar[list[str]] = ["-created_at", "-id"]
        indexes: ClassVar[list[models.Index]] = [
            models.Index(fields=["user", "-created_at", "-id"], name="security_event_user_recent"),
            models.Index(fields=["created_at"], name="security_event_created"),
        ]

    def __str__(self) -> str:
        return f"{self.kind} at {self.created_at:%Y-%m-%d %H:%M}"
