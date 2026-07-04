#!/usr/bin/env python3
"""AWS CDK application entry point for the Amazon-clone infrastructure.

Deploys three stacks into ``ap-south-1``:

* ``EcommerceDataStack``      — DynamoDB (single table), S3 images bucket, Cognito.
* ``EcommerceApiStack``       — Dockerised FastAPI Lambda + API Gateway HTTP API.
* ``EcommerceFrontendStack``  — Amplify Hosting app for the Next.js frontend.

Deploy-time configuration is read from the environment so no secrets live in the
repo. See the README for the full variable list.
"""
from __future__ import annotations

import os

import aws_cdk as cdk

from stacks.api_stack import ApiStack
from stacks.data_stack import DataStack
from stacks.frontend_stack import FrontendStack

account = os.getenv("CDK_DEFAULT_ACCOUNT") or os.getenv("AWS_ACCOUNT_ID")
region = os.getenv("CDK_DEFAULT_REGION") or os.getenv("AWS_REGION") or "ap-south-1"
env = cdk.Environment(account=account, region=region)

# Public Razorpay key id (safe to expose); the secret lives in SSM SecureString.
razorpay_key_id = os.getenv("RAZORPAY_KEY_ID", "")
razorpay_secret_param = os.getenv("RAZORPAY_SECRET_PARAM", "/ecommerce/razorpay/secret")
razorpay_webhook_param = os.getenv(
    "RAZORPAY_WEBHOOK_PARAM", "/ecommerce/razorpay/webhook"
)
allowed_origins = os.getenv("ALLOWED_ORIGINS", "*")

# Frontend (Amplify) wiring — only required when deploying EcommerceFrontendStack.
github_repo_url = os.getenv("GITHUB_REPO_URL", "")
github_token_secret = os.getenv("GITHUB_TOKEN_SECRET_NAME", "ecommerce/github-token")

app = cdk.App()

data = DataStack(app, "EcommerceDataStack", env=env)

api = ApiStack(
    app,
    "EcommerceApiStack",
    env=env,
    table=data.table,
    images_bucket=data.images_bucket,
    user_pool=data.user_pool,
    user_pool_client=data.user_pool_client,
    razorpay_key_id=razorpay_key_id,
    razorpay_secret_param=razorpay_secret_param,
    razorpay_webhook_param=razorpay_webhook_param,
    allowed_origins=allowed_origins,
)

FrontendStack(
    app,
    "EcommerceFrontendStack",
    env=env,
    api_url=api.api_url,
    user_pool=data.user_pool,
    user_pool_client=data.user_pool_client,
    razorpay_key_id=razorpay_key_id,
    github_repo_url=github_repo_url,
    github_token_secret_name=github_token_secret,
)

app.synth()
