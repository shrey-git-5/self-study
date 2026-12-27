from rest_framework import status
from rest_framework.exceptions import APIException


class _CodedError(APIException):
    """An API error whose body carries a code the client can act on."""

    message: str
    code: str

    def __init__(self) -> None:
        super().__init__({"detail": self.message, "code": self.code})


class AINotConfigured(_CodedError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    message = "AI features are not set up on this server. Add a Gemini API key to .env."
    code = "ai_not_configured"


class QueueUnavailable(_CodedError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    message = "Background work is not available right now. Try again shortly."
    code = "queue_unavailable"


class DailyGenerationLimitReached(_CodedError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    message = "You have used all of today's AI generations. The count resets at midnight UTC."
    code = "daily_generation_limit"


class SpendingLimitReached(_CodedError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    message = "This server has reached its AI spending limit for today. It resets at midnight UTC."
    code = "spending_limit"
