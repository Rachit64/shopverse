"""Frontend stack: AWS Amplify Hosting app for the Next.js 15 SSR frontend.

Connected to a GitHub repository; the PAT is read from Secrets Manager at deploy
time (never stored in the template). Deploy this stack last, once the repo has
been pushed and the token secret created.
"""
from __future__ import annotations

from aws_cdk import CfnOutput, SecretValue, Stack
from aws_cdk import aws_amplify as amplify
from aws_cdk import aws_cognito as cognito
from aws_cdk import aws_iam as iam
from constructs import Construct

BUILD_SPEC = """version: 1
applications:
  - appRoot: frontend
    frontend:
      phases:
        preBuild:
          commands:
            - npm ci
        build:
          commands:
            - npm run build
      artifacts:
        baseDirectory: .next
        files:
          - '**/*'
      cache:
        paths:
          - node_modules/**/*
          - .next/cache/**/*
"""


class FrontendStack(Stack):
    def __init__(
        self,
        scope: Construct,
        construct_id: str,
        *,
        api_url: str,
        user_pool: cognito.IUserPool,
        user_pool_client: cognito.IUserPoolClient,
        razorpay_key_id: str,
        github_repo_url: str,
        github_token_secret_name: str,
        **kwargs: object,
    ) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # Service role so Amplify's SSR compute can write logs.
        service_role = iam.Role(
            self,
            "AmplifyServiceRole",
            assumed_by=iam.ServicePrincipal("amplify.amazonaws.com"),
            managed_policies=[
                iam.ManagedPolicy.from_aws_managed_policy_name(
                    "AdministratorAccess-Amplify"
                )
            ],
        )

        # Resolves to a {{resolve:secretsmanager:...}} reference (token stays out
        # of the synthesized template).
        access_token = SecretValue.secrets_manager(
            github_token_secret_name
        ).unsafe_unwrap()

        env_vars = [
            amplify.CfnApp.EnvironmentVariableProperty(name=n, value=v)
            for n, v in {
                "NEXT_PUBLIC_API_URL": api_url,
                "NEXT_PUBLIC_COGNITO_USER_POOL_ID": user_pool.user_pool_id,
                "NEXT_PUBLIC_COGNITO_CLIENT_ID": user_pool_client.user_pool_client_id,
                "NEXT_PUBLIC_AWS_REGION": self.region,
                "NEXT_PUBLIC_RAZORPAY_KEY_ID": razorpay_key_id,
                "AMPLIFY_MONOREPO_APP_ROOT": "frontend",
                "AMPLIFY_DIFF_DEPLOY": "false",
            }.items()
        ]

        app = amplify.CfnApp(
            self,
            "AmplifyApp",
            name="amazon-clone-frontend",
            repository=github_repo_url,
            access_token=access_token,
            platform="WEB_COMPUTE",  # Next.js SSR
            iam_service_role=service_role.role_arn,
            build_spec=BUILD_SPEC,
            environment_variables=env_vars,
        )

        branch = amplify.CfnBranch(
            self,
            "MainBranch",
            app_id=app.attr_app_id,
            branch_name="main",
            enable_auto_build=True,
            stage="PRODUCTION",
            framework="Next.js - SSR",
        )
        branch.add_dependency(app)

        CfnOutput(self, "AmplifyAppId", value=app.attr_app_id)
        CfnOutput(self, "AmplifyDefaultDomain", value=app.attr_default_domain)
        CfnOutput(
            self,
            "FrontendUrl",
            value=f"https://main.{app.attr_default_domain}",
        )
