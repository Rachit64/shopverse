"""FastAPI application entry point.

Runs locally under uvicorn (``uvicorn app.main:app``) and on AWS Lambda via the
Mangum adapter (``handler``).
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from mangum import Mangum

from app.core.config import get_settings
from app.routers import admin, cart, meta, orders, payments, products

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ecommerce")

settings = get_settings()

app = FastAPI(
    title="Amazon Clone API",
    version="1.0.0",
    description="Serverless FastAPI backend for the Amazon-style e-commerce clone.",
)

# Auth is via Bearer tokens (not cookies), so a wildcard origin is safe and lets
# the API accept the Amplify domain without a redeploy. Credentials are only
# enabled when explicit origins are configured.
_origins = settings.cors_origins
_wildcard = "*" in _origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=not _wildcard,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(meta.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(admin.router)


@app.exception_handler(RequestValidationError)
async def validation_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={"detail": "Validation error", "errors": exc.errors()},
    )


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500, content={"detail": "Internal server error"}
    )


# AWS Lambda entry point.
handler = Mangum(app)
