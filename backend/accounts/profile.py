from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.serializers import ProfileSerializer


class ProfileView(RetrieveUpdateAPIView[User]):
    """The signed-in person's own details. The address cannot be changed here."""

    serializer_class = ProfileSerializer
    permission_classes = (IsAuthenticated,)
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self) -> User:
        assert self.request.user.is_authenticated  # noqa: S101  guaranteed by the default permission
        return self.request.user


class AdultConfirmationView(APIView):
    """Records that the signed-in person says they are 18 or older. Keeps the first time."""

    permission_classes = (IsAuthenticated,)

    @extend_schema(request=None, responses={204: None})
    def post(self, request: Request) -> Response:
        assert request.user.is_authenticated  # noqa: S101  guaranteed by the permission
        User.objects.filter(pk=request.user.pk, adult_confirmed_at=None).update(
            adult_confirmed_at=timezone.now()
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
