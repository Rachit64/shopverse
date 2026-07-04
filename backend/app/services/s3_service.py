"""S3 helpers for product images (admin uploads via presigned PUT URLs)."""
from __future__ import annotations

import functools
import uuid
from typing import Any

import boto3

from app.core.config import get_settings


@functools.lru_cache
def _client() -> Any:
    settings = get_settings()
    return boto3.client("s3", region_name=settings.aws_region)


def create_upload_url(product_id: str, content_type: str) -> dict[str, str]:
    """Return a presigned PUT URL plus the public object URL for a new image."""
    settings = get_settings()
    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}.get(
        content_type, "jpg"
    )
    key = f"products/{product_id}/{uuid.uuid4().hex}.{ext}"
    upload_url = _client().generate_presigned_url(
        "put_object",
        Params={
            "Bucket": settings.images_bucket,
            "Key": key,
            "ContentType": content_type,
        },
        ExpiresIn=300,
    )
    public_url = (
        f"https://{settings.images_bucket}.s3.{settings.aws_region}"
        f".amazonaws.com/{key}"
    )
    return {"upload_url": upload_url, "public_url": public_url, "key": key}
