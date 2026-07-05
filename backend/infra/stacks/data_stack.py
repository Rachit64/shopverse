"""Data-layer stack: DynamoDB single table, S3 images bucket, Cognito user pool."""
from __future__ import annotations

from aws_cdk import CfnOutput, RemovalPolicy, Stack
from aws_cdk import aws_cognito as cognito
from aws_cdk import aws_dynamodb as dynamodb
from aws_cdk import aws_s3 as s3
from constructs import Construct


class DataStack(Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs: object) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # --- DynamoDB single table ------------------------------------------- #
        self.table = dynamodb.Table(
            self,
            "EcommerceTable",
            table_name="EcommerceTable",
            partition_key=dynamodb.Attribute(
                name="PK", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="SK", type=dynamodb.AttributeType.STRING
            ),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=RemovalPolicy.DESTROY,  # demo project: easy teardown
            point_in_time_recovery=False,
        )
        self.table.add_global_secondary_index(
            index_name="GSI1",
            partition_key=dynamodb.Attribute(
                name="GSI1PK", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="GSI1SK", type=dynamodb.AttributeType.STRING
            ),
            projection_type=dynamodb.ProjectionType.ALL,
        )

        # --- S3 bucket for product images ------------------------------------ #
        # Objects are publicly readable (product photos); uploads happen via
        # short-lived presigned PUT URLs minted by the backend.
        self.images_bucket = s3.Bucket(
            self,
            "ImagesBucket",
            block_public_access=s3.BlockPublicAccess(
                block_public_acls=True,
                ignore_public_acls=True,
                block_public_policy=False,
                restrict_public_buckets=False,
            ),
            public_read_access=True,
            removal_policy=RemovalPolicy.DESTROY,
            auto_delete_objects=True,
            cors=[
                s3.CorsRule(
                    allowed_methods=[
                        s3.HttpMethods.GET,
                        s3.HttpMethods.PUT,
                        s3.HttpMethods.HEAD,
                    ],
                    allowed_origins=["*"],
                    allowed_headers=["*"],
                    max_age=3000,
                )
            ],
        )

        # --- Cognito user pool ----------------------------------------------- #
        self.user_pool = cognito.UserPool(
            self,
            "UserPool",
            user_pool_name="ecommerce-users",
            self_sign_up_enabled=True,
            sign_in_aliases=cognito.SignInAliases(email=True),
            auto_verify=cognito.AutoVerifiedAttrs(email=True),
            standard_attributes=cognito.StandardAttributes(
                email=cognito.StandardAttribute(required=True, mutable=True)
            ),
            password_policy=cognito.PasswordPolicy(
                min_length=8,
                require_lowercase=True,
                require_uppercase=True,
                require_digits=True,
                require_symbols=False,
            ),
            account_recovery=cognito.AccountRecovery.EMAIL_ONLY,
            # ESSENTIALS feature plan is required for choice-based (USER_AUTH)
            # sign-in with the email one-time-code factor used by admin login.
            feature_plan=cognito.FeaturePlan.ESSENTIALS,
            removal_policy=RemovalPolicy.DESTROY,
        )

        # Allow both the classic password factor (regular shoppers) and the
        # email OTP factor (passwordless admin sign-in) as first-auth factors.
        # SignInPolicy is not yet exposed on the L2 UserPool in this CDK version,
        # so set it via an escape hatch — this deep-merges into Policies and
        # leaves the L2-generated PasswordPolicy intact.
        cfn_user_pool = self.user_pool.node.default_child
        cfn_user_pool.add_property_override(
            "Policies.SignInPolicy.AllowedFirstAuthFactors",
            ["PASSWORD", "EMAIL_OTP"],
        )

        self.user_pool_client = self.user_pool.add_client(
            "WebClient",
            user_pool_client_name="ecommerce-web",
            generate_secret=False,  # public SPA client
            auth_flows=cognito.AuthFlow(
                user_password=True,
                user_srp=True,
                user=True,  # ALLOW_USER_AUTH — choice-based email OTP for admins
            ),
            prevent_user_existence_errors=True,
            access_token_validity=None,
        )

        cognito.CfnUserPoolGroup(
            self,
            "AdminGroup",
            user_pool_id=self.user_pool.user_pool_id,
            group_name="admin",
            description="Administrators who can manage products",
        )

        # --- Outputs --------------------------------------------------------- #
        CfnOutput(self, "TableName", value=self.table.table_name)
        CfnOutput(self, "ImagesBucketName", value=self.images_bucket.bucket_name)
        CfnOutput(self, "UserPoolId", value=self.user_pool.user_pool_id)
        CfnOutput(
            self,
            "UserPoolClientId",
            value=self.user_pool_client.user_pool_client_id,
        )
