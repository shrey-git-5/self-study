"""Times in a video, written as minutes:seconds. Models get those right far more often than a
number of seconds."""

from typing import Annotated

from pydantic import StringConstraints

type VideoTime = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^\d{1,3}:[0-5]\d$")
]


def seconds(time: str) -> int:
    minutes, rest = time.split(":")
    return int(minutes) * 60 + int(rest)


def written(value: int) -> str:
    return f"{value // 60}:{value % 60:02}"
