"""Create the single table in DynamoDB Local and seed products.

Used only for local development (docker-compose). In AWS the table is created by
the CDK ``DataStack``. Run with::

    python -m app.seed.local_init
"""
from __future__ import annotations

import time

import boto3
from botocore.exceptions import ClientError

from app.core.config import get_settings
from app.seed.seed import seed


def create_table() -> None:
    settings = get_settings()
    client = boto3.client(
        "dynamodb",
        region_name=settings.aws_region,
        endpoint_url=settings.dynamodb_endpoint_url or None,
    )
    try:
        client.create_table(
            TableName=settings.table_name,
            AttributeDefinitions=[
                {"AttributeName": "PK", "AttributeType": "S"},
                {"AttributeName": "SK", "AttributeType": "S"},
                {"AttributeName": "GSI1PK", "AttributeType": "S"},
                {"AttributeName": "GSI1SK", "AttributeType": "S"},
            ],
            KeySchema=[
                {"AttributeName": "PK", "KeyType": "HASH"},
                {"AttributeName": "SK", "KeyType": "RANGE"},
            ],
            GlobalSecondaryIndexes=[
                {
                    "IndexName": "GSI1",
                    "KeySchema": [
                        {"AttributeName": "GSI1PK", "KeyType": "HASH"},
                        {"AttributeName": "GSI1SK", "KeyType": "RANGE"},
                    ],
                    "Projection": {"ProjectionType": "ALL"},
                }
            ],
            BillingMode="PAY_PER_REQUEST",
        )
        print(f"Creating table '{settings.table_name}'…")
        waiter = client.get_waiter("table_exists")
        waiter.wait(TableName=settings.table_name)
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ResourceInUseException":
            print(f"Table '{settings.table_name}' already exists.")
        else:
            raise


def main() -> None:
    # DynamoDB Local can take a moment to accept connections.
    for attempt in range(10):
        try:
            create_table()
            break
        except Exception as exc:  # pragma: no cover - startup race
            print(f"Waiting for DynamoDB Local ({attempt + 1}/10): {exc}")
            time.sleep(2)
    seed()


if __name__ == "__main__":
    main()
