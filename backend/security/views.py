from django.db.models import QuerySet
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated

from security.models import SecurityEvent
from security.serializers import SecurityEventSerializer


class SecurityEventListView(ListAPIView[SecurityEvent]):
    """The signed-in person's own authentication history, newest first."""

    serializer_class = SecurityEventSerializer
    permission_classes = (IsAuthenticated,)
    queryset = SecurityEvent.objects.none()

    def get_queryset(self) -> QuerySet[SecurityEvent]:
        return SecurityEvent.objects.filter(user=self.request.user.pk)
