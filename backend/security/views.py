from django.db.models import QuerySet
from rest_framework.generics import ListAPIView

from security.models import SecurityEvent
from security.serializers import SecurityEventSerializer


class SecurityEventListView(ListAPIView[SecurityEvent]):
    """The signed-in person's own authentication history, newest first."""

    serializer_class = SecurityEventSerializer
    queryset = SecurityEvent.objects.none()

    def get_queryset(self) -> QuerySet[SecurityEvent]:
        return SecurityEvent.objects.filter(user=self.request.user.pk)
