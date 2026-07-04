"""Razorpay integration: create orders and verify payment/webhook signatures.

Signature verification is implemented directly with HMAC-SHA256 (rather than the
SDK helper) so it is deterministic and unit-testable without network access. Order
creation uses the official ``razorpay`` client and only runs at request time.
"""
from __future__ import annotations

import hashlib
import hmac
from typing import Any

import razorpay

from app.core.config import get_settings


def _client() -> razorpay.Client:
    settings = get_settings()
    client = razorpay.Client(
        auth=(settings.razorpay_key_id, settings.resolved_razorpay_secret)
    )
    client.set_app_details({"title": "amazon-clone", "version": "1.0.0"})
    return client


def create_order(amount_paise: int, receipt: str) -> dict[str, Any]:
    """Create a Razorpay order. ``amount_paise`` is INR * 100 (Razorpay unit)."""
    order: dict[str, Any] = _client().order.create(
        {
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
            "payment_capture": 1,
        }
    )
    return order


def verify_payment_signature(
    razorpay_order_id: str, razorpay_payment_id: str, signature: str
) -> bool:
    """Verify the checkout callback signature: HMAC(order_id|payment_id)."""
    secret = get_settings().resolved_razorpay_secret.encode("utf-8")
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(secret, message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    """Verify a Razorpay webhook using the configured webhook secret."""
    secret = get_settings().resolved_webhook_secret.encode("utf-8")
    if not secret:
        return False
    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
