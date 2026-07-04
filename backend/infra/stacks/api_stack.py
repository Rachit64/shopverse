"""API stack: containerised FastAPI Lambda fronted by an API Gateway HTTP API."""
from __future__ import annotations

import os

from aws_cdk import CfnOutput, Duration, Stack
from aws_cdk import aws_apigatewayv2 as apigwv2
from aws_cdk import aws_apigatewayv2_integrations as integrations
from aws_cdk import aws_cognito as cognito
from aws_cdk import aws_dynamodb as dynamodb
from aws_cdk import aws_ecr_assets as ecr_assets
from aws_cdk import aws_iam as iam
from aws_cdk import aws_lambda as lambda_
from aws_cdk import aws_s3 as s3
from constructs import Construct

# infra/stacks/api_stack.py -> backend/ is two directories up.
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


class ApiStack(Stack):
    def __init__(
        self,
        scope: Construct,
        construct_id: str,
        *,
        table: dynamodb.ITable,
        images_bucket: s3.IBucket,
        user_pool: cognito.IUserPool,
        user_pool_client: cognito.IUserPoolClient,
        razorpay_key_id: str,
        razorpay_secret_param: str,
        razorpay_webhook_param: str,
        allowed_origins: str,
        **kwargs: object,
    ) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # --- Lambda (Docker image, Python 3.12) ------------------------------ #
        fn = lambda_.DockerImageFunction(
            self,
            "ApiFunction",
            code=lambda_.DockerImageCode.from_image_asset(
                directory=BACKEND_DIR,
                file="Dockerfile",
                platform=ecr_assets.Platform.LINUX_ARM64,
            ),
            architecture=lambda_.Architecture.ARM_64,
            memory_size=512,
            timeout=Duration.seconds(30),
            environment={
                "ENV": "prod",
                "TABLE_NAME": table.table_name,
                "IMAGES_BUCKET": images_bucket.bucket_name,
                "COGNITO_USER_POOL_ID": user_pool.user_pool_id,
                "COGNITO_CLIENT_ID": user_pool_client.user_pool_client_id,
                "ADMIN_GROUP": "admin",
                "RAZORPAY_KEY_ID": razorpay_key_id,
                "RAZORPAY_SECRET_SSM_PARAM": razorpay_secret_param,
                "RAZORPAY_WEBHOOK_SSM_PARAM": razorpay_webhook_param,
                "ALLOWED_ORIGINS": allowed_origins,
            },
        )

        # --- IAM grants ------------------------------------------------------ #
        table.grant_read_write_data(fn)
        images_bucket.grant_read_write(fn)

        secret_arns = [
            self.format_arn(
                service="ssm",
                resource="parameter",
                resource_name=param.lstrip("/"),
            )
            for param in (razorpay_secret_param, razorpay_webhook_param)
        ]
        fn.add_to_role_policy(
            iam.PolicyStatement(
                actions=["ssm:GetParameter"],
                resources=secret_arns,
            )
        )
        # Decrypt SecureString values, scoped to SSM via the service condition.
        fn.add_to_role_policy(
            iam.PolicyStatement(
                actions=["kms:Decrypt"],
                resources=["*"],
                conditions={
                    "StringEquals": {
                        "kms:ViaService": f"ssm.{self.region}.amazonaws.com"
                    }
                },
            )
        )

        # --- HTTP API -------------------------------------------------------- #
        http_api = apigwv2.HttpApi(
            self,
            "HttpApi",
            api_name="ecommerce-api",
            default_integration=integrations.HttpLambdaIntegration(
                "LambdaIntegration", handler=fn
            ),
        )

        self.api_url = http_api.api_endpoint
        CfnOutput(self, "ApiUrl", value=http_api.api_endpoint)
