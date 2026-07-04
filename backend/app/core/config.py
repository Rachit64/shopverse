"""Application configuration loaded from the environment.

Secrets (Razorpay key secret / webhook secret) are resolved from SSM Parameter
Store when running on Lambda, and fall back to plain environment variables for
local development.
"""
from __future__ import annotations

import functools
import logging
import os

import boto3
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("ecommerce.config")


def _resolve_secret(env_value: str, ssm_param_name: str, region: str) -> str:
    """Return ``env_value`` if set, otherwise fetch the SecureString from SSM.

    Keeps secrets out of Lambda plaintext environment variables while still
    allowing a simple ``.env`` workflow locally.
    """
    if env_value:
        return env_value
    if not ssm_param_name:
        return ""
    try:
        client = boto3.client("ssm", region_name=region)
        resp = client.get_parameter(Name=ssm_param_name, WithDecryption=True)
        return str(resp["Parameter"]["Value"])
    except Exception:  # pragma: no cover - network/permission failures
        logger.exception("Failed to load secret from SSM parameter %s", ssm_param_name)
        return ""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Runtime
    env: str = "local"  # "local" | "prod"
    aws_region: str = "ap-south-1"

    # Data stores
    table_name: str = "EcommerceTable"
    images_bucket: str = ""
    dynamodb_endpoint_url: str = ""  # set for DynamoDB Local, empty in AWS

    # Cognito
    cognito_user_pool_id: str = ""
    cognito_client_id: str = ""
    admin_group: str = "admin"

    # Razorpay (KEY_ID is public; SECRET/WEBHOOK are sensitive)
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    razorpay_secret_ssm_param: str = ""
    razorpay_webhook_ssm_param: str = ""

    # CORS: comma-separated list of allowed origins
    allowed_origins: str = "http://localhost:3000"

    # Local-only auth bypass for smoke testing without a deployed Cognito pool.
    # Never honoured when env == "prod".
    dev_no_auth: bool = False

    @property
    def is_prod(self) -> bool:
        return self.env == "prod"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def cognito_issuer(self) -> str:
        return (
            f"https://cognito-idp.{self.aws_region}.amazonaws.com/"
            f"{self.cognito_user_pool_id}"
        )

    @property
    def cognito_jwks_url(self) -> str:
        return f"{self.cognito_issuer}/.well-known/jwks.json"

    @property
    def resolved_razorpay_secret(self) -> str:
        return _resolve_secret(
            self.razorpay_key_secret, self.razorpay_secret_ssm_param, self.aws_region
        )

    @property
    def resolved_webhook_secret(self) -> str:
        return _resolve_secret(
            self.razorpay_webhook_secret,
            self.razorpay_webhook_ssm_param,
            self.aws_region,
        )

    @property
    def auth_bypass_enabled(self) -> bool:
        return self.dev_no_auth and not self.is_prod


@functools.lru_cache
def get_settings() -> Settings:
    settings = Settings()
    # Allow standard AWS_REGION / AWS_DEFAULT_REGION to override the default.
    region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION")
    if region:
        settings.aws_region = region
    return settings
