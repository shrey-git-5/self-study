from typing import TYPE_CHECKING

from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request

if TYPE_CHECKING:
    # At runtime this module is loaded while rest_framework.views is still importing.
    from rest_framework.views import APIView


class IsAdult(IsAuthenticated):
    """The default for every endpoint, so study data and AI stay closed until 18+ is confirmed."""

    message = "Confirm that you are 18 or older first."
    code = "age_confirmation_required"

    def has_permission(self, request: Request, view: "APIView") -> bool:
        if not super().has_permission(request, view):
            return False
        assert request.user.is_authenticated  # noqa: S101  checked by the line above
        return request.user.is_adult
