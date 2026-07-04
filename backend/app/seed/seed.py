"""Idempotent product seeder.

Run against DynamoDB Local or a deployed table::

    python -m app.seed.seed

Because each product carries a stable ``id``, re-running overwrites rather than
duplicating. Targets the table named by ``TABLE_NAME`` (and ``DYNAMODB_ENDPOINT_URL``
when set for local development).
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import cast

from app.db import dynamo

SEED_FILE = Path(__file__).parent / "products.json"


def load_products() -> list[dict[str, object]]:
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    return cast(list[dict[str, object]], data)


def seed() -> int:
    now = datetime.now(timezone.utc).isoformat()
    products = load_products()
    for product in products:
        record = dict(product)
        record.setdefault("created_at", now)
        record["updated_at"] = now
        dynamo.put_product(record)
    print(f"Seeded {len(products)} products into '{dynamo._table().name}'.")
    return len(products)


if __name__ == "__main__":
    seed()
