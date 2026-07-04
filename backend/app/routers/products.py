"""Public product browsing: list with filters/sort, detail, categories."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status

from app.db import dynamo
from app.db.models import Product

router = APIRouter(prefix="/products", tags=["products"])

SortBy = Literal["newest", "price_asc", "price_desc", "rating", "name"]


def _matches(product: dict[str, object], q: str | None) -> bool:
    if not q:
        return True
    needle = q.lower()
    name = str(product.get("name", "")).lower()
    desc = str(product.get("description", "")).lower()
    category = str(product.get("category", "")).lower()
    return needle in name or needle in desc or needle in category


@router.get("", response_model=list[Product])
def list_products(
    q: str | None = Query(default=None, description="Free-text search"),
    category: str | None = Query(default=None),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    sort: SortBy = Query(default="newest"),
) -> list[Product]:
    products = dynamo.scan_products()

    filtered = [
        p
        for p in products
        if _matches(p, q)
        and (category is None or p.get("category") == category)
        and (min_price is None or int(p.get("price", 0)) >= min_price)
        and (max_price is None or int(p.get("price", 0)) <= max_price)
    ]

    reverse = sort in {"price_desc", "rating", "newest"}
    if sort in {"price_asc", "price_desc"}:
        filtered.sort(key=lambda p: int(p.get("price", 0)), reverse=reverse)
    elif sort == "rating":
        filtered.sort(key=lambda p: float(p.get("rating", 0)), reverse=True)
    elif sort == "name":
        filtered.sort(key=lambda p: str(p.get("name", "")).lower())
    else:  # newest
        filtered.sort(key=lambda p: str(p.get("created_at", "")), reverse=True)

    return [Product(**p) for p in filtered]


@router.get("/{product_id}", response_model=Product)
def get_product(product_id: str) -> Product:
    product = dynamo.get_product(product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found"
        )
    return Product(**product)
