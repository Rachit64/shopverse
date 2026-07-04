"""Razorpay signature verification tests (no network required)."""
from __future__ import annotations

import hashlib
import hmac

from app.services import razorpay_service

SECRET = "test_secret_value"


def _sign(message: str) -> str:
    return hmac.new(SECRET.encode(), message.encode(), hashlib.sha256).hexdigest()


def test_valid_payment_signature_accepted() -> None:
    order_id, payment_id = "order_ABC123", "pay_XYZ789"
    signature = _sign(f"{order_id}|{payment_id}")
    assert razorpay_service.verify_payment_signature(order_id, payment_id, signature)


def test_tampered_payment_signature_rejected() -> None:
    order_id, payment_id = "order_ABC123", "pay_XYZ789"
    good = _sign(f"{order_id}|{payment_id}")
    tampered = good[:-1] + ("0" if good[-1] != "0" else "1")
    assert not razorpay_service.verify_payment_signature(
        order_id, payment_id, tampered
    )


def test_wrong_order_id_rejected() -> None:
    signature = _sign("order_ABC123|pay_XYZ789")
    assert not razorpay_service.verify_payment_signature(
        "order_DIFFERENT", "pay_XYZ789", signature
    )


def test_webhook_signature_roundtrip() -> None:
    body = b'{"event":"payment.captured"}'
    signature = hmac.new(
        b"test_webhook_secret", body, hashlib.sha256
    ).hexdigest()
    assert razorpay_service.verify_webhook_signature(body, signature)
    assert not razorpay_service.verify_webhook_signature(body, "deadbeef")
