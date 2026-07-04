"""Health check and category listing."""
from __future__ import annotations

from fastapi import APIRouter

from app.db import dynamo

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/categories", response_model=list[str])
def categories() -> list[str]:
    seen = {str(p.get("category")) for p in dynamo.scan_products() if p.get("category")}
    return sorted(seen)
