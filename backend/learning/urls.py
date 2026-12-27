from django.urls import path

from learning import views

urlpatterns = [
    path("account/defaults/", views.LearnerDefaultsView.as_view(), name="learner-defaults"),
    path("account/onboarding/", views.LearnerProfileView.as_view(), name="onboarding"),
    path("goals/", views.GoalListView.as_view(), name="goals"),
    path("goals/<int:pk>/", views.GoalView.as_view(), name="goal"),
    path("goals/<int:pk>/paths/", views.GoalPathView.as_view(), name="goal-paths"),
    path("paths/<int:pk>/", views.PathView.as_view(), name="path"),
    path("paths/<int:pk>/accept/", views.PathAcceptView.as_view(), name="path-accept"),
    path("paths/<int:pk>/order/", views.PathOrderView.as_view(), name="path-order"),
    path("paths/<int:pk>/schedule/", views.PathScheduleView.as_view(), name="path-schedule"),
    path("paths/<int:pk>/modules/", views.PathModulesView.as_view(), name="path-modules"),
    path("modules/<int:pk>/", views.ModuleView.as_view(), name="module"),
    path("modules/<int:pk>/lessons/", views.ModuleLessonsView.as_view(), name="module-lessons"),
    path("lessons/<int:pk>/", views.LessonView.as_view(), name="lesson"),
]
