"""The questions a new learner is asked once, and what is left of them afterwards."""

from learning.models import Goal, LearnerProfile


def finish_onboarding(goal: Goal) -> None:
    """Creating a goal ends the questions and takes its topic off the learner's list."""
    profile, _ = LearnerProfile.objects.select_for_update().get_or_create(user=goal.user)
    if profile.topics and _same(profile.topics[0], goal):
        # These answers were about the first topic only.
        profile.purpose = profile.details = ""
    profile.topics = [topic for topic in profile.topics if not _same(topic, goal)]
    profile.status = LearnerProfile.Status.FINISHED
    profile.save()


def _same(topic: dict[str, str], goal: Goal) -> bool:
    return topic["name"].casefold() == goal.statement.casefold()
