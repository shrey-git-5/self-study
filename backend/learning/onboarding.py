"""The questions a new learner is asked once."""

from learning.models import Goal, LearnerProfile


def finish_onboarding(goal: Goal) -> None:
    """Creating a goal ends the questions. The answers about it now live on the goal."""
    LearnerProfile.objects.update_or_create(
        user=goal.user,
        defaults={
            "status": LearnerProfile.Status.FINISHED,
            "purpose": "",
            "area": "",
            "topic": "",
        },
    )
