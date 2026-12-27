"""Study days worked out from lesson lengths and the learner's daily time."""

from dataclasses import dataclass
from datetime import date, timedelta
from math import ceil

from learning.models import Lesson


@dataclass(frozen=True)
class Session:
    lesson_id: int
    minutes: int


@dataclass(frozen=True)
class StudyDay:
    date: date
    sessions: list[Session]


@dataclass(frozen=True)
class Schedule:
    days: list[StudyDay]
    total_minutes: int
    finishes_on: date | None
    target_date: date | None
    # Minutes a day that would meet the target date. None if there is no such date, or it is met,
    # or it has passed.
    minutes_needed: int | None


def build_schedule(
    lessons: list[Lesson], daily_minutes: int | None, start: date, target_date: date | None
) -> Schedule:
    """Fill each day in order. A lesson longer than what is left continues the next day.

    Without a daily time there are no days to fill, only a total.
    """
    total = sum(lesson.estimated_minutes for lesson in lessons)
    if daily_minutes is None:
        return Schedule([], total, None, target_date, None)
    days: list[StudyDay] = []
    sessions: list[Session] = []
    free = daily_minutes
    for lesson in lessons:
        remaining = lesson.estimated_minutes
        while remaining:
            if not free:
                days.append(StudyDay(start + timedelta(days=len(days)), sessions))
                sessions, free = [], daily_minutes
            minutes = min(remaining, free)
            sessions.append(Session(lesson.pk, minutes))
            remaining -= minutes
            free -= minutes
    if sessions:
        days.append(StudyDay(start + timedelta(days=len(days)), sessions))

    finishes_on = days[-1].date if days else None
    minutes_needed = None
    if finishes_on and target_date and start <= target_date < finishes_on:
        minutes_needed = ceil(total / ((target_date - start).days + 1))
    return Schedule(days, total, finishes_on, target_date, minutes_needed)
