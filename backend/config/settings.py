"""Django settings.

Everything environment-specific comes from environment variables, documented in
.env.example. Defaults are the secure choice, so a missing variable either fails at
startup or leaves protection on.
"""

from datetime import timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote

import environ
from celery.schedules import crontab
from django.core.exceptions import ImproperlyConfigured
from django.utils.csp import CSP

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env()
environ.Env.read_env(BASE_DIR.parent / ".env")

SECRET_KEY = env.str("DJANGO_SECRET_KEY")
if len(SECRET_KEY) < 50:
    raise ImproperlyConfigured("DJANGO_SECRET_KEY must be at least 50 random characters.")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=[])
FRONTEND_ORIGIN = env.str("FRONTEND_ORIGIN").rstrip("/")
ADMIN_ENABLED = env.bool("DJANGO_ADMIN_ENABLED", default=False)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    "allauth",
    "allauth.account",
    "allauth.socialaccount",
    "allauth.socialaccount.providers.google",
    "allauth.usersessions",
    "allauth.headless",
    "accounts",
    "security",
    "ai",
    "learning",
    "videos",
    "study",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# --- Data stores ---

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env.str("POSTGRES_DB"),
        "USER": env.str("POSTGRES_USER"),
        "PASSWORD": env.str("POSTGRES_PASSWORD"),
        "HOST": env.str("POSTGRES_HOST"),
        "PORT": env.int("POSTGRES_PORT", default=5432),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REDIS_URL = "redis://:{password}@{host}:{port}".format(
    password=quote(env.str("REDIS_PASSWORD"), safe=""),
    host=env.str("REDIS_HOST"),
    port=env.int("REDIS_PORT", default=6379),
)
# Rate limits live in the cache, so it must be shared between worker processes.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": f"{REDIS_URL}/0",
        "KEY_PREFIX": "self-study",
    }
}

# --- Sessions, cookies and transport ---

SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = int(timedelta(days=14).total_seconds())
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = not DEBUG
CSRF_TRUSTED_ORIGINS = [FRONTEND_ORIGIN]

TRUSTED_PROXY_COUNT = env.int("TRUSTED_PROXY_COUNT", default=0)
if TRUSTED_PROXY_COUNT:
    # The proxy must overwrite this header, otherwise a client could claim to use HTTPS.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = not DEBUG
SECURE_HSTS_SECONDS = 0 if DEBUG else int(timedelta(days=365).total_seconds())
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_CSP = {
    "default-src": [CSP.SELF],
    "object-src": [CSP.NONE],
    "base-uri": [CSP.NONE],
    "frame-ancestors": [CSP.NONE],
    "form-action": [CSP.SELF],
}

# --- Passwords ---

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("email", "name")},
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

PASSWORD_RESET_TIMEOUT = int(timedelta(hours=1).total_seconds())

# --- Authentication (django-allauth) ---

AUTH_USER_MODEL = "accounts.User"
# W004 looks for unique=True. A stricter, case-insensitive constraint is on the model.
SILENCED_SYSTEM_CHECKS = ["auth.W004"]
AUTHENTICATION_BACKENDS = ["allauth.account.auth_backends.AuthenticationBackend"]
LOGIN_URL = f"{FRONTEND_ORIGIN}/sign-in"

OTP_LIFETIME_SECONDS = 5 * 60
OTP_MAX_ATTEMPTS = 5
ALLAUTH_USER_CODE_FORMAT = {"numeric": True, "dashed": False, "length": 6}
ALLAUTH_TRUSTED_PROXY_COUNT = TRUSTED_PROXY_COUNT

ACCOUNT_ADAPTER = "accounts.adapter.AccountAdapter"
ACCOUNT_USER_MODEL_USERNAME_FIELD = None
ACCOUNT_USER_DISPLAY = "accounts.models.display_name"
SOCIALACCOUNT_ADAPTER = "accounts.adapter.SocialAccountAdapter"
ACCOUNT_LOGIN_METHODS = {"email"}
ACCOUNT_SIGNUP_FIELDS = ["email*", "password1*"]
ACCOUNT_SIGNUP_FORM_CLASS = "accounts.forms.SignupForm"
ACCOUNT_EMAIL_SUBJECT_PREFIX = ""
ACCOUNT_EMAIL_NOTIFICATIONS = True

ACCOUNT_EMAIL_VERIFICATION = "mandatory"
ACCOUNT_EMAIL_VERIFICATION_BY_CODE_ENABLED = True
ACCOUNT_EMAIL_VERIFICATION_SUPPORTS_RESEND = True
ACCOUNT_EMAIL_VERIFICATION_BY_CODE_TIMEOUT = OTP_LIFETIME_SECONDS
ACCOUNT_EMAIL_VERIFICATION_BY_CODE_MAX_ATTEMPTS = OTP_MAX_ATTEMPTS

# A set rather than True: True would also ask for a code after Google sign-in.
# ACCOUNT_LOGIN_BY_CODE_ENABLED stays off because it adds sign-in without a password.
ACCOUNT_LOGIN_BY_CODE_REQUIRED = {"password"}
ACCOUNT_LOGIN_BY_CODE_SUPPORTS_RESEND = True
ACCOUNT_LOGIN_BY_CODE_TIMEOUT = OTP_LIFETIME_SECONDS
ACCOUNT_LOGIN_BY_CODE_MAX_ATTEMPTS = OTP_MAX_ATTEMPTS

# Merged over allauth's defaults. "login_code_*" and "code_attempt" are ours; see
# accounts/adapter.py and accounts/views.py. "confirm_email" is the cooldown between
# verification codes sent to one address.
ACCOUNT_RATE_LIMITS = {
    "confirm_email": "1/60s/key",
    "login_code_cooldown": "1/60s/key",
    "login_code_issue": "10/h/key",
    "code_attempt": f"{OTP_MAX_ATTEMPTS}/15m/key",
    "reset_password": "20/m/ip,5/h/key",
}

GOOGLE_OAUTH_CLIENT_ID = env.str("GOOGLE_OAUTH_CLIENT_ID", default="")
GOOGLE_OAUTH_CLIENT_SECRET = env.str("GOOGLE_OAUTH_CLIENT_SECRET", default="")
SOCIALACCOUNT_PROVIDERS = {
    "google": {
        "SCOPE": ["openid", "email", "profile"],
        "AUTH_PARAMS": {"access_type": "online", "prompt": "select_account"},
        "OAUTH_PKCE_ENABLED": True,
        "APPS": (
            [{"client_id": GOOGLE_OAUTH_CLIENT_ID, "secret": GOOGLE_OAUTH_CLIENT_SECRET, "key": ""}]
            if GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET
            else []
        ),
    }
}

HEADLESS_ONLY = True
HEADLESS_ADAPTER = "accounts.adapter.HeadlessAdapter"
# Cookie sessions only. The "app" client would hand session tokens to the caller.
HEADLESS_CLIENTS = ["browser"]
# Absolute, so emailed links never depend on the request's Host header.
HEADLESS_FRONTEND_URLS = {
    "account_confirm_email": f"{FRONTEND_ORIGIN}/verify-email",
    "account_reset_password": f"{FRONTEND_ORIGIN}/forgot-password",
    "account_reset_password_from_key": f"{FRONTEND_ORIGIN}/reset-password#{{key}}",
    "account_signup": f"{FRONTEND_ORIGIN}/sign-up",
    "socialaccount_login_error": f"{FRONTEND_ORIGIN}/auth/callback",
}

# --- Email ---

MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.smtp.EmailBackend",
        "OPTIONS": {
            "host": env.str("EMAIL_HOST"),
            "port": env.int("EMAIL_PORT"),
            "username": env.str("EMAIL_HOST_USER", default=""),
            "password": env.str("EMAIL_HOST_PASSWORD", default=""),
            "use_tls": env.bool("EMAIL_USE_TLS", default=True),
            "timeout": 10,
        },
    }
}
DEFAULT_FROM_EMAIL = env.str("DEFAULT_FROM_EMAIL")

# --- API ---

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["accounts.permissions.IsAdult"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.UserRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"user": "120/min"},
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "NUM_PROXIES": TRUSTED_PROXY_COUNT,
}
SPECTACULAR_SETTINGS = {
    "TITLE": "Self Study API",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "ENUM_NAME_OVERRIDES": {
        "JobStatus": "ai.models.GenerationJob.Status",
        "PathStatus": "learning.models.Path.Status",
    },
}

# --- Background jobs ---

CELERY_BROKER_URL = f"{REDIS_URL}/1"
CELERY_TASK_IGNORE_RESULT = True
# A separate queue lets the browser tests run beside a normal development worker.
CELERY_TASK_DEFAULT_QUEUE = env.str("CELERY_QUEUE", default="celery")
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_TIMEZONE = "UTC"
CELERY_BEAT_SCHEDULE = {
    "refresh-video-details": {
        "task": "videos.tasks.refresh_details",
        "schedule": crontab(hour="2", minute="30"),
    },
    "clear-expired-sessions": {
        "task": "security.tasks.clear_expired_sessions",
        "schedule": crontab(hour="2", minute="0"),
    },
    "purge-old-security-events": {
        "task": "security.tasks.purge_old_security_events",
        "schedule": crontab(hour="2", minute="15"),
    },
}
SECURITY_EVENT_RETENTION = timedelta(days=180)

# --- AI ---

GEMINI_API_KEY = env.str("GEMINI_API_KEY", default="")
AI_MODEL = env.str("AI_MODEL", default="gemini-3.5-flash-lite")
# Used while the first is overloaded. It must not cost more, because costs use the prices below.
AI_FALLBACK_MODEL = env.str("AI_FALLBACK_MODEL", default="gemini-3.1-flash-lite")
AI_INPUT_USD_PER_MILLION = Decimal(env.str("AI_INPUT_USD_PER_MILLION", default="0.30"))
AI_OUTPUT_USD_PER_MILLION = Decimal(env.str("AI_OUTPUT_USD_PER_MILLION", default="2.50"))
AI_DAILY_GENERATIONS_PER_USER = env.int("AI_DAILY_GENERATIONS_PER_USER", default=100)
AI_DAILY_SPEND_LIMIT_USD = Decimal(env.str("AI_DAILY_SPEND_LIMIT_INR", default="100")) / Decimal(
    env.str("INR_PER_USD", default="93")
)

# --- YouTube ---

YOUTUBE_API_KEY = env.str("YOUTUBE_API_KEY", default="")
# Replaced by a local server in tests.
YOUTUBE_API_URL = env.str("YOUTUBE_API_URL", default="https://www.googleapis.com/youtube/v3")
# Google allows 100 searches a day for each project. A few are left for searches made elsewhere.
YOUTUBE_DAILY_SEARCHES = env.int("YOUTUBE_DAILY_SEARCHES", default=95)

# --- Internationalisation and static files ---

LANGUAGE_CODE = "en"
TIME_ZONE = "UTC"
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
    # It reports every step of every font that goes into a PDF.
    "loggers": {"fontTools": {"level": "WARNING"}},
}
