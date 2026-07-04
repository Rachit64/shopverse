"""Single-table key builder tests."""
from __future__ import annotations

from app.db import models as m


def test_product_keys() -> None:
    assert m.product_pk("elec-001") == "PRODUCT#elec-001"
    assert m.product_sk() == "META"
    assert m.category_gsi1pk("Electronics") == "CATEGORY#Electronics"


def test_price_sort_key_is_zero_padded_and_lexically_ordered() -> None:
    cheap = m.price_gsi1sk(499, "a")
    mid = m.price_gsi1sk(4999, "b")
    dear = m.price_gsi1sk(89999, "c")
    # Zero padding guarantees lexical order matches numeric order.
    assert cheap < mid < dear
    assert cheap.startswith("0" * 6)


def test_user_and_cart_keys() -> None:
    assert m.user_pk("sub-123") == "USER#sub-123"
    assert m.cart_sk("elec-001") == "CART#elec-001"
    assert m.cart_sk("x").startswith(m.CART_SK_PREFIX)


def test_order_and_pending_keys() -> None:
    sk = m.order_sk("2026-07-04T10:00:00+00:00", "ord-1")
    assert sk.startswith(m.ORDER_SK_PREFIX)
    assert "ord-1" in sk
    assert m.pending_sk("ref-1") == "PENDING#ref-1"


def test_decimal_roundtrip() -> None:
    assert m.from_dynamo(m.to_dynamo(4.5)) == 4.5
    assert m.from_dynamo(m.to_dynamo(10)) == 10
    nested = {"price": 4999, "rating": 4.6, "images": ["a", "b"]}
    assert m.from_dynamo(m.to_dynamo(nested)) == nested
