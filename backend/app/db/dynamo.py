"""Single-table DynamoDB data-access layer.

All persistence goes through this module so the key schema lives in exactly one
place. Repository functions return plain ``dict`` items (already converted out of
DynamoDB ``Decimal``); routers wrap them in Pydantic models.
"""
from __future__ import annotations

import functools
from typing import Any

import boto3
from boto3.dynamodb.conditions import Attr, Key

from app.core.config import get_settings
from app.db import models as m


@functools.lru_cache
def _table() -> Any:
    settings = get_settings()
    kwargs: dict[str, Any] = {"region_name": settings.aws_region}
    if settings.dynamodb_endpoint_url:
        kwargs["endpoint_url"] = settings.dynamodb_endpoint_url
    resource = boto3.resource("dynamodb", **kwargs)
    return resource.Table(settings.table_name)


def _clean(item: dict[str, Any]) -> dict[str, Any]:
    """Strip internal key attributes and decode Decimals for API responses."""
    out = {k: v for k, v in item.items() if k not in {"PK", "SK", "GSI1PK", "GSI1SK"}}
    return m.from_dynamo(out)  # type: ignore[return-value]


# --------------------------------------------------------------------------- #
# Products
# --------------------------------------------------------------------------- #


def put_product(product: dict[str, Any]) -> None:
    item = m.to_dynamo(dict(product))
    assert isinstance(item, dict)
    item["PK"] = m.product_pk(product["id"])
    item["SK"] = m.product_sk()
    item["GSI1PK"] = m.category_gsi1pk(product["category"])
    item["GSI1SK"] = m.price_gsi1sk(int(product["price"]), product["id"])
    item["entity"] = "PRODUCT"
    _table().put_item(Item=item)


def get_product(product_id: str) -> dict[str, Any] | None:
    resp = _table().get_item(
        Key={"PK": m.product_pk(product_id), "SK": m.product_sk()}
    )
    item = resp.get("Item")
    return _clean(item) if item else None


def scan_products() -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    kwargs: dict[str, Any] = {"FilterExpression": Attr("entity").eq("PRODUCT")}
    while True:
        resp = _table().scan(**kwargs)
        items.extend(resp.get("Items", []))
        lek = resp.get("LastEvaluatedKey")
        if not lek:
            break
        kwargs["ExclusiveStartKey"] = lek
    return [_clean(i) for i in items]


def update_product_fields(product_id: str, updates: dict[str, Any]) -> None:
    """Patch selected attributes of a product (admin edit)."""
    if not updates:
        return
    payload = m.to_dynamo(dict(updates))
    assert isinstance(payload, dict)
    names: dict[str, str] = {}
    values: dict[str, Any] = {}
    sets: list[str] = []
    for i, (field, val) in enumerate(payload.items()):
        names[f"#f{i}"] = field
        values[f":v{i}"] = val
        sets.append(f"#f{i} = :v{i}")
    # Keep the category / price GSI keys in sync when they change.
    if "category" in updates:
        names["#g1p"] = "GSI1PK"
        values[":g1p"] = m.category_gsi1pk(updates["category"])
        sets.append("#g1p = :g1p")
    if "price" in updates:
        names["#g1s"] = "GSI1SK"
        values[":g1s"] = m.price_gsi1sk(int(updates["price"]), product_id)
        sets.append("#g1s = :g1s")
    _table().update_item(
        Key={"PK": m.product_pk(product_id), "SK": m.product_sk()},
        UpdateExpression="SET " + ", ".join(sets),
        ExpressionAttributeNames=names,
        ExpressionAttributeValues=values,
    )


def decrement_stock(product_id: str, qty: int) -> None:
    """Atomically reduce stock, guarding against overselling."""
    _table().update_item(
        Key={"PK": m.product_pk(product_id), "SK": m.product_sk()},
        UpdateExpression="SET stock = stock - :q",
        ConditionExpression=Attr("stock").gte(qty),
        ExpressionAttributeValues={":q": qty},
    )


# --------------------------------------------------------------------------- #
# Cart
# --------------------------------------------------------------------------- #


def get_cart_items(sub: str) -> list[dict[str, Any]]:
    resp = _table().query(
        KeyConditionExpression=Key("PK").eq(m.user_pk(sub))
        & Key("SK").begins_with(m.CART_SK_PREFIX)
    )
    return [_clean(i) for i in resp.get("Items", [])]


def put_cart_item(sub: str, item: dict[str, Any]) -> None:
    record = m.to_dynamo(dict(item))
    assert isinstance(record, dict)
    record["PK"] = m.user_pk(sub)
    record["SK"] = m.cart_sk(item["product_id"])
    record["entity"] = "CART"
    _table().put_item(Item=record)


def delete_cart_item(sub: str, product_id: str) -> None:
    _table().delete_item(
        Key={"PK": m.user_pk(sub), "SK": m.cart_sk(product_id)}
    )


def clear_cart(sub: str) -> None:
    items = _table().query(
        KeyConditionExpression=Key("PK").eq(m.user_pk(sub))
        & Key("SK").begins_with(m.CART_SK_PREFIX),
        ProjectionExpression="PK, SK",
    ).get("Items", [])
    with _table().batch_writer() as batch:
        for it in items:
            batch.delete_item(Key={"PK": it["PK"], "SK": it["SK"]})


# --------------------------------------------------------------------------- #
# Orders
# --------------------------------------------------------------------------- #


def put_order(order: dict[str, Any]) -> None:
    record = m.to_dynamo(dict(order))
    assert isinstance(record, dict)
    record["PK"] = m.user_pk(order["user_sub"])
    record["SK"] = m.order_sk(order["created_at"], order["id"])
    record["GSI1PK"] = m.order_status_gsi1pk(order["status"])
    record["GSI1SK"] = f"{order['created_at']}#{order['id']}"
    record["entity"] = "ORDER"
    _table().put_item(Item=record)


def get_order(sub: str, iso_ts: str, order_id: str) -> dict[str, Any] | None:
    resp = _table().get_item(
        Key={"PK": m.user_pk(sub), "SK": m.order_sk(iso_ts, order_id)}
    )
    item = resp.get("Item")
    return _clean(item) if item else None


def find_order_by_id(sub: str, order_id: str) -> dict[str, Any] | None:
    """Order ids are unique per user; locate one without knowing its timestamp."""
    resp = _table().query(
        KeyConditionExpression=Key("PK").eq(m.user_pk(sub))
        & Key("SK").begins_with(m.ORDER_SK_PREFIX),
        FilterExpression=Attr("id").eq(order_id),
    )
    items = resp.get("Items", [])
    return _clean(items[0]) if items else None


def list_orders(sub: str) -> list[dict[str, Any]]:
    resp = _table().query(
        KeyConditionExpression=Key("PK").eq(m.user_pk(sub))
        & Key("SK").begins_with(m.ORDER_SK_PREFIX),
        ScanIndexForward=False,  # newest first
    )
    return [_clean(i) for i in resp.get("Items", [])]


# --------------------------------------------------------------------------- #
# Pending checkouts (created at create-order, promoted to a real order on
# successful payment verification, so an order only exists once paid).
# --------------------------------------------------------------------------- #


def put_pending_order(sub: str, order_ref: str, payload: dict[str, Any]) -> None:
    record = m.to_dynamo(dict(payload))
    assert isinstance(record, dict)
    record["PK"] = m.user_pk(sub)
    record["SK"] = m.pending_sk(order_ref)
    record["entity"] = "PENDING"
    _table().put_item(Item=record)


def get_pending_order(sub: str, order_ref: str) -> dict[str, Any] | None:
    resp = _table().get_item(
        Key={"PK": m.user_pk(sub), "SK": m.pending_sk(order_ref)}
    )
    item = resp.get("Item")
    return m.from_dynamo(dict(item)) if item else None  # type: ignore[return-value]


def delete_pending_order(sub: str, order_ref: str) -> None:
    _table().delete_item(
        Key={"PK": m.user_pk(sub), "SK": m.pending_sk(order_ref)}
    )
