import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR.parent / ".env")

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"
# Render sets this to the site's address. Empty anywhere else, where DEBUG allows localhost.
ALLOWED_HOSTS = [host for host in [os.environ.get("RENDER_EXTERNAL_HOSTNAME")] if host]
TOMTOM_API_KEY = os.environ.get("TOMTOM_API_KEY", "")

INSTALLED_APPS = ["trips"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.middleware.gzip.GZipMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "config.urls"

# The built page. In development Vite serves the page instead.
WHITENOISE_ROOT = BASE_DIR.parent / "frontend" / "dist"
WHITENOISE_INDEX_FILE = True
WHITENOISE_MAX_AGE = 0  # so a new release shows at once
WHITENOISE_IMMUTABLE_FILE_TEST = r"^/assets/"  # Vite puts a content hash in these names

SILENCED_SYSTEM_CHECKS = [
    "security.W003",  # CSRF protects cookies and logins, and there are none
    "security.W004",  # Render serves the site over HTTPS and redirects HTTP itself,
    "security.W008",  # so Django does neither HSTS nor redirects
]

DATABASES = {}
USE_TZ = True
TIME_ZONE = "UTC"

# Holds weather forecasts. The default of 300 entries is too few for a long trip.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "OPTIONS": {"MAX_ENTRIES": 3000},
    }
}
