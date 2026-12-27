"""The boundary to the AI service. Nothing else imports the Gemini SDK."""

from dataclasses import dataclass
from typing import Any, Protocol

import httpx2
from django.conf import settings
from google import genai
from google.genai import errors, types
from pydantic import BaseModel


class ProviderUnavailable(Exception):
    """The service could not be reached, or is overloaded. Trying later may work."""


class ProviderRejected(Exception):
    """The service refused the request, for example because of the key or the model."""


@dataclass(frozen=True)
class GenerationRequest:
    instructions: str
    # Always treated as data. It may contain text written by learners or found online.
    content: str
    max_output_tokens: int


@dataclass(frozen=True)
class Reply:
    """The unvalidated JSON text, empty if the service declined to answer."""

    text: str
    model: str
    input_tokens: int
    output_tokens: int


class AIProvider(Protocol):
    def generate(self, request: GenerationRequest, schema: type[BaseModel]) -> Reply: ...


# Gemini rejects a schema whose limits allow too many combinations, and does not support all of
# them. They become part of the description, and our own check of the answer still enforces them.
LIMITS = {
    "minLength": "at least {} characters",
    "maxLength": "at most {} characters",
    "minItems": "at least {} items",
    "maxItems": "at most {} items",
    "minimum": "at least {}",
    "maximum": "at most {}",
}


def supported_schema(node: Any) -> Any:
    """Move the limits in a JSON Schema from its rules to its descriptions."""
    if isinstance(node, list):
        return [supported_schema(item) for item in node]
    if not isinstance(node, dict):
        return node
    limits = {key: value for key, value in node.items() if key in LIMITS and isinstance(value, int)}
    schema = {key: supported_schema(value) for key, value in node.items() if key not in limits}
    if limits:
        text = ", ".join(LIMITS[key].format(value) for key, value in limits.items())
        schema["description"] = f"{node.get('description', '')} Limits: {text}.".strip()
    return schema


class GeminiProvider:
    REQUEST_TIMEOUT_MS = 100_000
    ATTEMPTS = 3

    def generate(self, request: GenerationRequest, schema: type[BaseModel]) -> Reply:
        config = types.GenerateContentConfig(
            system_instruction=request.instructions,
            max_output_tokens=request.max_output_tokens,
            response_mime_type="application/json",
            response_json_schema=supported_schema(schema.model_json_schema()),
        )
        http_options = types.HttpOptions(
            timeout=self.REQUEST_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=self.ATTEMPTS),
        )
        try:
            with genai.Client(api_key=settings.GEMINI_API_KEY, http_options=http_options) as client:
                response = client.models.generate_content(
                    model=settings.AI_MODEL, contents=request.content, config=config
                )
        except errors.APIError as error:
            if error.code == 429 or error.code >= 500:
                raise ProviderUnavailable(f"{error.code} {error.status}") from error
            raise ProviderRejected(f"{error.code} {error.status}") from error
        except httpx2.HTTPError as error:
            raise ProviderUnavailable(type(error).__name__) from error

        usage = response.usage_metadata or types.GenerateContentResponseUsageMetadata()
        return Reply(
            text=response.text or "",
            model=settings.AI_MODEL,
            input_tokens=usage.prompt_token_count or 0,
            # Thinking is billed as output.
            output_tokens=(usage.candidates_token_count or 0) + (usage.thoughts_token_count or 0),
        )
