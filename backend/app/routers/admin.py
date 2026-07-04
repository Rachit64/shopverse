"""Protected admin endpoints (Cognito group ``admin``): product CRUD + uploads."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.auth import CurrentUser, require_admin
from app.db import dynamo
from app.db.models import Product, ProductCreate, ProductUpdate
from app.services import s3_service

router = APIRouter(prefix="/admin", tags=["admin"])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ImageUrlRequest(BaseModel):
    content_type: str = "image/jpeg"


@router.post("/products", response_model=Product, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate, _: CurrentUser = Depends(require_admin)
) -> Product:
    now = _now()
    product = Product(
        id=uuid.uuid4().hex,
        created_at=now,
        updated_at=now,
        **payload.model_dump(),
    )
    dynamo.put_product(product.model_dump())
    return product


@router.put("/products/{product_id}", response_model=Product)
def update_product(
    product_id: str,
    payload: ProductUpdate,
    _: CurrentUser = Depends(require_admin),
) -> Product:
    existing = dynamo.get_product(product_id)
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Product not found"
        )
    updates = payload.model_dump(exclude_none=True)
    updates["updated_at"] = _now()
    dynamo.update_product_fields(product_id, updates)
    refreshed = dynamo.get_product(product_id)
    assert refreshed is not None
    return Product(**refreshed)


@router.post("/products/{product_id}/image-url")
def create_image_upload_url(
    product_id: str,
    payload: ImageUrlRequest,
    _: CurrentUser = Depends(require_admin),
) -> dict[str, str]:
    return s3_service.create_upload_url(product_id, payload.content_type)
