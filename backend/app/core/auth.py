"""Cognito JWT validation used as FastAPI dependencies.

The frontend sends the Cognito **id token** as ``Authorization: Bearer <jwt>``.
We verify the RS256 signature against the pool's JWKS (cached), and check the
issuer, audience (app client id) and ``token_use``.
"""
from __future__ import annotations

import functools

import jwt
from fastapi import Depends, Header, HTTPException, status
from jwt import PyJWKClient
from pydantic import BaseModel

from app.core.config import Settings, get_settings


class CurrentUser(BaseModel):
    sub: str
    email: str | None = None
    groups: list[str] = []

    @property
    def is_admin_of(self) -> str:
        return self.sub


@functools.lru_cache
def _jwk_client(jwks_url: str) -> PyJWKClient:
    # PyJWKClient caches signing keys internally; we cache the client per URL.
    return PyJWKClient(jwks_url)


def _decode(token: str, settings: Settings) -> CurrentUser:
    try:
        signing_key = _jwk_client(settings.cognito_jwks_url).get_signing_key_from_jwt(
            token
        )
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=settings.cognito_client_id,
            issuer=settings.cognito_issuer,
            options={"require": ["exp", "iss", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    if claims.get("token_use") != "id":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Expected a Cognito id token",
        )

    return CurrentUser(
        sub=str(claims["sub"]),
        email=claims.get("email"),
        groups=list(claims.get("cognito:groups", []) or []),
    )


def _extract_bearer(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return authorization.split(" ", 1)[1].strip()


def get_current_user(
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    # Local-only escape hatch so the app can be smoke-tested without a real pool.
    if settings.auth_bypass_enabled:
        return CurrentUser(
            sub="dev-user", email="dev@example.com", groups=[settings.admin_group]
        )
    token = _extract_bearer(authorization)
    return _decode(token, settings)


def require_admin(
    user: CurrentUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    if settings.admin_group not in user.groups:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return user
