"""Authenticated cart operations. Cart persists per Cognito user (sub)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import CurrentUser, get_current_user
from app.db import dynamo
from app.db.models import CartItemInput, CartView
from app.services import cart_service

router = APIRouter(prefix="/cart", tags=["cart"])


@router.get("", response_model=CartView)
def get_cart(user: CurrentUser = Depends(get_current_user)) -> CartView:
    return cart_service.build_cart_view(user.sub)


@router.post("", response_model=CartView)
def upsert_item(
    payload: CartItemInput, user: CurrentUser = Depends(get_current_user)
) -> CartView:
    product = dynamo.get_product(payload.product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found"
        )
    if int(product["stock"]) < payload.quantity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {product['stock']} in stock",
        )
    dynamo.put_cart_item(
        user.sub, {"product_id": payload.product_id, "quantity": payload.quantity}
    )
    return cart_service.build_cart_view(user.sub)


@router.delete("/{product_id}", response_model=CartView)
def remove_item(
    product_id: str, user: CurrentUser = Depends(get_current_user)
) -> CartView:
    dynamo.delete_cart_item(user.sub, product_id)
    return cart_service.build_cart_view(user.sub)
