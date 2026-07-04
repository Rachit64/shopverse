"""Test configuration: set deterministic settings before the app imports them."""
from __future__ import annotations

import os

os.environ.setdefault("ENV", "local")
os.environ.setdefault("AWS_REGION", "ap-south-1")
os.environ.setdefault("RAZORPAY_KEY_ID", "rzp_test_dummy")
os.environ.setdefault("RAZORPAY_KEY_SECRET", "test_secret_value")
os.environ.setdefault("RAZORPAY_WEBHOOK_SECRET", "test_webhook_secret")
os.environ.setdefault("COGNITO_USER_POOL_ID", "ap-south-1_testpool")
os.environ.setdefault("COGNITO_CLIENT_ID", "testclientid")

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()
