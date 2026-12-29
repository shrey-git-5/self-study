import json
from typing import Any

from pydantic import BaseModel, Field

from ai.provider import LIMITS, supported_schema
from learning.plans import PlanReply


class Example(BaseModel):
    minutes: int = Field(ge=5, le=600, description="Study time.")
    # A property may share its name with a limit.
    minimum: str = Field(max_length=20)


def limits_in(node: Any) -> list[str]:
    if isinstance(node, dict):
        found = [key for key, value in node.items() if key in LIMITS and isinstance(value, int)]
        return found + [key for value in node.values() for key in limits_in(value)]
    if isinstance(node, list):
        return [key for value in node for key in limits_in(value)]
    return []


def test_limits_move_into_descriptions() -> None:
    properties = supported_schema(Example.model_json_schema())["properties"]

    assert properties["minutes"]["description"] == ("Study time. Limits: at most 600, at least 5.")
    assert properties["minimum"]["description"] == "Limits: at most 20 characters."
    assert "minimum" not in properties["minutes"]


def test_gemini_gets_the_path_schema_without_limits() -> None:
    schema = PlanReply.model_json_schema()

    assert limits_in(schema)
    assert limits_in(supported_schema(schema)) == []
    assert "at most 12 items" in json.dumps(supported_schema(schema))
