from rest_framework.generics import RetrieveUpdateAPIView

from accounts.models import User
from accounts.serializers import ProfileSerializer


class ProfileView(RetrieveUpdateAPIView[User]):
    """The signed-in person's own details. The address cannot be changed here."""

    serializer_class = ProfileSerializer
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self) -> User:
        assert self.request.user.is_authenticated  # noqa: S101  guaranteed by the default permission
        return self.request.user
