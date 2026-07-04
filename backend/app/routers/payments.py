"""Razorpay Checkout payment flow.

1. ``POST /payments/create-order`` — server recomputes the cart total, creates a
   Razorpay order, and stores a PENDING checkout (address + item snapshot).
2. Frontend opens Razorpay Checkout; on success it posts the signature back.
3. ``POST /payments/verify`` — the HMAC signature is verified server-side; only
   then is the real order persisted, stock decremented and the cart cleared.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from botocore.exceptions import ClientError
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.auth import CurrentUser, get_current_user
from app.db import dynamo
from app.db.models import (
    CreateOrderRequest,
    CreateOrderResponse,
    Order,
    OrderStatus,
    VerifyPaymentRequest,
)
from app.services import cart_service, razorpay_service
from app.core.config import get_settings

logger = logging.getLogger("ecommerce.payments")
router = APIRouter(prefix="/payments", tags=["payments"])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.post("/create-order", response_model=CreateOrderResponse)
def create_order(
    body: CreateOrderRequest, user: CurrentUser = Depends(get_current_user)
) -> CreateOrderResponse:
    items = cart_service.hydrate_cart(user.sub)
    if not items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty"
        )
    for item in items:
        if item.stock < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"'{item.name}' has only {item.stock} left in stock",
            )

    subtotal = cart_service.cart_subtotal(items)
    shipping = cart_service.shipping_fee(subtotal)
    total = subtotal + shipping
    order_ref = uuid.uuid4().hex
    amount_paise = total * 100

    rzp_order = razorpay_service.create_order(amount_paise, receipt=order_ref)

    order_items = [
        {
            "product_id": i.product_id,
            "name": i.name,
            "price": i.price,
            "quantity": i.quantity,
            "image": i.image,
        }
        for i in items
    ]
    dynamo.put_pending_order(
        user.sub,
        order_ref,
        {
            "order_ref": order_ref,
            "razorpay_order_id": rzp_order["id"],
            "items": order_items,
            "subtotal": subtotal,
            "shipping_fee": shipping,
            "total": total,
            "address": body.address.model_dump(),
            "created_at": _now(),
        },
    )

    settings = get_settings()
    return CreateOrderResponse(
        razorpay_order_id=str(rzp_order["id"]),
        razorpay_key_id=settings.razorpay_key_id,
        amount=amount_paise,
        order_ref=order_ref,
    )


@router.post("/verify", response_model=Order)
def verify_payment(
    body: VerifyPaymentRequest, user: CurrentUser = Depends(get_current_user)
) -> Order:
    if not razorpay_service.verify_payment_signature(
        body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment signature verification failed",
        )

    pending = dynamo.get_pending_order(user.sub, body.order_ref)
    if pending is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Pending order not found"
        )
    if pending["razorpay_order_id"] != body.razorpay_order_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Razorpay order id mismatch",
        )

    now = _now()
    order = Order(
        id=body.order_ref,
        user_sub=user.sub,
        items=pending["items"],
        subtotal=int(pending["subtotal"]),
        shipping_fee=int(pending["shipping_fee"]),
        total=int(pending["total"]),
        address=pending["address"],
        status=OrderStatus.PAID,
        razorpay_order_id=body.razorpay_order_id,
        razorpay_payment_id=body.razorpay_payment_id,
        created_at=pending.get("created_at", now),
        updated_at=now,
    )
    dynamo.put_order(order.model_dump())

    # Best-effort stock decrement (payment is already captured in test mode).
    for item in order.items:
        try:
            dynamo.decrement_stock(item.product_id, item.quantity)
        except ClientError:
            logger.warning("Stock decrement failed for %s", item.product_id)

    dynamo.delete_pending_order(user.sub, body.order_ref)
    dynamo.clear_cart(user.sub)
    return order


@router.post("/webhook")
async def razorpay_webhook(request: Request) -> dict[str, str]:
    """Optional Razorpay webhook receiver (signature-verified)."""
    raw = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")
    if not razorpay_service.verify_webhook_signature(raw, signature):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook signature"
        )
    logger.info("Received verified Razorpay webhook")
    return {"status": "ok"}
