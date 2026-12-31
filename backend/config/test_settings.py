"""Settings for tests: dummy secrets, so tests never use a real key."""

import os

os.environ["DJANGO_SECRET_KEY"] = "test-secret"
os.environ["ORS_API_KEY"] = "test-key"

from .settings import *  # noqa: E402, F403
