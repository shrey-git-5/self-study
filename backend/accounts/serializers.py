from typing import ClassVar

from rest_framework import serializers

from accounts.models import User


class ProfileSerializer(serializers.ModelSerializer[User]):
    class Meta:
        model = User
        fields: ClassVar[list[str]] = ["name", "email"]
        read_only_fields: ClassVar[list[str]] = ["email"]
