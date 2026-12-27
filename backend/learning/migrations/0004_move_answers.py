"""Separate from the schema changes, because PostgreSQL refuses to alter a table that has
changed rows waiting in the same transaction."""

from typing import Any

from django.db import migrations

AREAS = {
    "arts": "academic",
    "science": "academic",
    "engineering": "technology",
}
PURPOSES = {
    "understand": "subject",
    "assignment": "subject",
    "other": "subject",
    "skill": "work",
    "interest": "explore",
}
LAST_STEP = 5


def to_new_answers(apps: Any, schema_editor: Any) -> None:
    goals = apps.get_model("learning", "Goal").objects
    profiles = apps.get_model("learning", "LearnerProfile").objects
    for old, new in AREAS.items():
        goals.filter(area=old).update(area=new)
    for old, new in PURPOSES.items():
        goals.filter(purpose=old).update(purpose=new)
        profiles.filter(purpose=old).update(purpose=new)

    for profile in profiles.all():
        if profile.stage == "graduate":
            # There is no such choice now, so it is kept in the learner's own words.
            profile.stage = "other"
            profile.background = ", ".join(filter(None, ["Recent graduate", profile.background]))[
                :150
            ]
        # One topic is asked for now. The first was the one to be planned first.
        if profile.status != "finished" and profile.topics:
            topic = profile.topics[0]
            profile.topic = topic["name"]
            profile.area = AREAS.get(topic["area"], topic["area"])
        # The questions have a new order. The page stops at the first one without an answer.
        if profile.status != "finished":
            profile.step = LAST_STEP
        profile.save()


def to_old_answers(apps: Any, schema_editor: Any) -> None:
    """Choices the old questions did not have become their nearest one."""
    goals = apps.get_model("learning", "Goal").objects
    profiles = apps.get_model("learning", "LearnerProfile").objects
    areas = {"technology": "engineering", "data": "engineering", "money": "business"}
    areas |= {"academic": "science", "cooking": "other", "hobbies": "other"}
    purposes = {"subject": "understand", "work": "skill", "explore": "interest"}
    purposes |= {"today": "understand"}
    for new, old in areas.items():
        goals.filter(area=new).update(area=old)
    for new, old in purposes.items():
        goals.filter(purpose=new).update(purpose=old)
        profiles.filter(purpose=new).update(purpose=old)
    for profile in profiles.all():
        if profile.topic:
            area = areas.get(profile.area, profile.area) or "other"
            profile.topics = [{"name": profile.topic, "area": area}]
        if profile.stage in ("business", "job_seeker", "homemaker", "retired"):
            profile.stage = "independent"
        profile.step = min(profile.step, 4)
        profile.save()


class Migration(migrations.Migration):
    dependencies = [("learning", "0003_broader_first_questions")]

    operations = [migrations.RunPython(to_new_answers, to_old_answers)]
