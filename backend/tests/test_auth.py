"""Auth dependency tests: bearer parsing and admin gating."""
from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.core import auth
from app.core.auth import CurrentUser
from app.core.config import Settings


def test_missing_bearer_rejected() -> None:
    with pytest.raises(HTTPException) as exc:
        auth._extract_bearer(None)
    assert exc.value.status_code == 401


def test_malformed_bearer_rejected() -> None:
    with pytest.raises(HTTPException):
        auth._extract_bearer("Token abc")


def test_extract_bearer_ok() -> None:
    assert auth._extract_bearer("Bearer abc.def.ghi") == "abc.def.ghi"


def test_auth_bypass_returns_dev_admin() -> None:
    settings = Settings(env="local", dev_no_auth=True, admin_group="admin")
    user = auth.get_current_user(authorization=None, settings=settings)
    assert user.sub == "dev-user"
    assert "admin" in user.groups


def test_require_admin_blocks_non_admin() -> None:
    settings = Settings(admin_group="admin")
    non_admin = CurrentUser(sub="u1", groups=["shoppers"])
    with pytest.raises(HTTPException) as exc:
        auth.require_admin(user=non_admin, settings=settings)
    assert exc.value.status_code == 403


def test_require_admin_allows_admin() -> None:
    settings = Settings(admin_group="admin")
    admin_user = CurrentUser(sub="u2", groups=["admin"])
    assert auth.require_admin(user=admin_user, settings=settings) is admin_user
