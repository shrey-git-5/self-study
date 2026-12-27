from typing import ClassVar

from rest_framework import serializers

from ai.models import GenerationJob


class GenerationJobSerializer(serializers.ModelSerializer[GenerationJob]):
    error = serializers.CharField(source="get_error_code_display", read_only=True)

    class Meta:
        model = GenerationJob
        fields: ClassVar[list[str]] = [
            "id",
            "kind",
            "status",
            "error_code",
            "error",
            "created_at",
            "finished_at",
        ]
        read_only_fields = fields


class UsageSerializer(serializers.Serializer[dict[str, object]]):
    configured = serializers.BooleanField()
    used_today = serializers.IntegerField()
    daily_limit = serializers.IntegerField()
