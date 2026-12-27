from django.conf import settings
from django.db.models import QuerySet
from drf_spectacular.utils import extend_schema
from rest_framework.generics import RetrieveAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from ai.jobs import fail_stale_jobs, jobs_today
from ai.models import GenerationJob
from ai.serializers import GenerationJobSerializer, UsageSerializer


class JobView(RetrieveAPIView[GenerationJob]):
    serializer_class = GenerationJobSerializer
    queryset = GenerationJob.objects.none()

    def get_queryset(self) -> QuerySet[GenerationJob]:
        fail_stale_jobs()
        return GenerationJob.objects.filter(user=self.request.user.pk)


class UsageView(APIView):
    """How many of today's generations the signed-in learner has used."""

    @extend_schema(responses=UsageSerializer)
    def get(self, request: Request) -> Response:
        assert request.user.is_authenticated  # noqa: S101  guaranteed by the default permission
        usage = {
            "configured": bool(settings.GEMINI_API_KEY),
            "used_today": jobs_today(request.user),
            "daily_limit": settings.AI_DAILY_GENERATIONS_PER_USER,
        }
        return Response(UsageSerializer(usage).data)
