from django.urls import path

from ai import views

urlpatterns = [
    path("jobs/<uuid:pk>/", views.JobView.as_view(), name="job"),
    path("account/usage/", views.UsageView.as_view(), name="ai-usage"),
]
