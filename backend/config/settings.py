"""Django settings. The API stores nothing, so there is no database."""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ImproperlyConfigured(f"{name} is not set. See backend/.env.example.")
    return value


SECRET_KEY = require_env("DJANGO_SECRET_KEY")
ORS_API_KEY = require_env("ORS_API_KEY")
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"

# ".vercel.app" covers both preview and production deployments.
ALLOWED_HOSTS = ["localhost", "127.0.0.1", ".vercel.app"]

INSTALLED_APPS = ["rest_framework", "routing"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # The heatmap's 48 hours of weather shrink to a fraction of their size.
    "django.middleware.gzip.GZipMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
DATABASES = {}

# Per-instance memory cache: enough to protect the free API quotas.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "OPTIONS": {"MAX_ENTRIES": 5000},
    }
}

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": [],
    "UNAUTHENTICATED_USER": None,
    # Per visitor. One trip uses up to eight routing requests from the shared free quota.
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "trip-plan": "10/min",
        "corridor-weather": "10/min",
        "places": "90/min",
    },
    "EXCEPTION_HANDLER": "routing.exception_handler.handle_exception",
}

USE_TZ = True
TIME_ZONE = "UTC"
