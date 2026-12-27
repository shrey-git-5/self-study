from celery import shared_task
from django.conf import settings
from django.core.management import call_command
from django.utils import timezone

from security.models import SecurityEvent


@shared_task
def clear_expired_sessions() -> None:
    call_command("clearsessions")


@shared_task
def purge_old_security_events() -> int:
    cutoff = timezone.now() - settings.SECURITY_EVENT_RETENTION
    deleted, _ = SecurityEvent.objects.filter(created_at__lt=cutoff).delete()
    return deleted
