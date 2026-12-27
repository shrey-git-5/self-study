from allauth.account.decorators import secure_admin_login
from django.conf import settings
from django.contrib import admin
from django.urls import URLPattern, URLResolver, include, path
from drf_spectacular.views import SpectacularAPIView

from config.views import HealthView

urlpatterns: list[URLPattern | URLResolver] = [
    # OAuth callback endpoints only: HEADLESS_ONLY removes allauth's HTML pages.
    path("accounts/", include("allauth.urls")),
    path("_allauth/", include("accounts.auth_urls")),
    path("_allauth/", include("allauth.headless.urls")),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/account/", include("security.urls")),
]

if settings.DEBUG:
    urlpatterns.append(path("api/schema/", SpectacularAPIView.as_view(), name="schema"))

if settings.ADMIN_ENABLED:
    # Admin's own form checks a password only. Send staff through the full sign-in instead.
    admin.site.login = secure_admin_login(admin.site.login)  # type: ignore[method-assign]
    urlpatterns.append(path("admin/", admin.site.urls))
