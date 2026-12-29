from allauth.account.decorators import secure_admin_login
from django.conf import settings
from django.contrib import admin
from django.urls import URLPattern, URLResolver, include, path
from drf_spectacular.views import SpectacularAPIView

from accounts.profile import AdultConfirmationView, ProfileView
from config.views import HealthView

urlpatterns: list[URLPattern | URLResolver] = [
    # OAuth callback endpoints only: HEADLESS_ONLY removes allauth's HTML pages.
    path("accounts/", include("allauth.urls")),
    path("_allauth/browser/v1/", include("accounts.auth_urls")),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/account/", include("security.urls")),
    path("api/v1/account/profile/", ProfileView.as_view(), name="profile"),
    path(
        "api/v1/account/adult-confirmation/",
        AdultConfirmationView.as_view(),
        name="adult-confirmation",
    ),
    path("api/v1/", include("ai.urls")),
    path("api/v1/", include("learning.urls")),
    path("api/v1/", include("study.urls")),
]

if settings.DEBUG:
    urlpatterns.append(path("api/schema/", SpectacularAPIView.as_view(), name="schema"))

if settings.ADMIN_ENABLED:
    # Admin's own form checks a password only. Send staff through the full sign-in instead.
    admin.site.login = secure_admin_login(admin.site.login)  # type: ignore[method-assign]
    urlpatterns.append(path("admin/", admin.site.urls))
