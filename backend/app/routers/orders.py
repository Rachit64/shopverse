"""Authenticated order history."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import CurrentUser, get_current_user
from app.db import dynamo
from app.db.models import Order

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("", response_model=list[Order])
def list_orders(user: CurrentUser = Depends(get_current_user)) -> list[Order]:
    return [Order(**o) for o in dynamo.list_orders(user.sub)]


@router.get("/{order_id}", response_model=Order)
def get_order(
    order_id: str, user: CurrentUser = Depends(get_current_user)
) -> Order:
    order = dynamo.find_order_by_id(user.sub, order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Order not found"
        )
    return Order(**order)
