"""Pydantic v2 domain models and DynamoDB single-table key helpers.

Single-table design (table ``EcommerceTable``)::

    | Entity    | PK             | SK                        | GSI1PK             | GSI1SK                |
    |-----------|----------------|---------------------------|--------------------|-----------------------|
    | Product   | PRODUCT#<id>   | META                      | CATEGORY#<cat>     | <price:012d>#<id>     |
    | Cart item | USER#<sub>     | CART#<productId>          | -                  | -                     |
    | Order     | USER#<sub>     | ORDER#<isoTs>#<orderId>   | ORDERSTATUS#<st>   | <isoTs>#<orderId>     |
    | Profile   | USER#<sub>     | PROFILE                   | -                  | -                     |
"""
from __future__ import annotations

from decimal import Decimal
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

# --------------------------------------------------------------------------- #
# Key builders
# --------------------------------------------------------------------------- #

# Prices are stored in paise (integer) to avoid float issues; GSI sort key
# pads the rupee price to 12 digits so lexical order == numeric order.
PRICE_PAD = 12


def product_pk(product_id: str) -> str:
    return f"PRODUCT#{product_id}"


def product_sk() -> str:
    return "META"


def category_gsi1pk(category: str) -> str:
    return f"CATEGORY#{category}"


def price_gsi1sk(price: int, product_id: str) -> str:
    return f"{price:0{PRICE_PAD}d}#{product_id}"


def user_pk(sub: str) -> str:
    return f"USER#{sub}"


def cart_sk(product_id: str) -> str:
    return f"CART#{product_id}"


CART_SK_PREFIX = "CART#"


def order_sk(iso_ts: str, order_id: str) -> str:
    return f"ORDER#{iso_ts}#{order_id}"


ORDER_SK_PREFIX = "ORDER#"


def order_status_gsi1pk(status: str) -> str:
    return f"ORDERSTATUS#{status}"


def pending_sk(order_ref: str) -> str:
    """A checkout in progress; promoted to ``ORDER#`` only after payment."""
    return f"PENDING#{order_ref}"


def profile_sk() -> str:
    return "PROFILE"


# --------------------------------------------------------------------------- #
# Enums
# --------------------------------------------------------------------------- #


class OrderStatus(str, Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    SHIPPED = "SHIPPED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


# --------------------------------------------------------------------------- #
# Domain models
# --------------------------------------------------------------------------- #


class ProductBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=4000)
    category: str = Field(min_length=1, max_length=80)
    price: int = Field(ge=0, description="Price in whole rupees (INR)")
    stock: int = Field(ge=0)
    images: list[str] = Field(default_factory=list, max_length=8)
    rating: float = Field(default=0.0, ge=0, le=5)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1, max_length=4000)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    price: int | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    images: list[str] | None = Field(default=None, max_length=8)
    rating: float | None = Field(default=None, ge=0, le=5)


class Product(ProductBase):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    created_at: str
    updated_at: str


class CartItemInput(BaseModel):
    product_id: str = Field(min_length=1)
    quantity: int = Field(ge=1, le=99)


class CartItem(BaseModel):
    product_id: str
    quantity: int
    # Denormalised snapshot for quick cart rendering (re-validated at checkout).
    name: str
    price: int
    image: str | None = None
    stock: int


class CartView(BaseModel):
    items: list[CartItem]
    subtotal: int
    item_count: int


class Address(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=6, max_length=20)
    line1: str = Field(min_length=1, max_length=200)
    line2: str | None = Field(default=None, max_length=200)
    city: str = Field(min_length=1, max_length=80)
    state: str = Field(min_length=1, max_length=80)
    pincode: str = Field(min_length=4, max_length=12)

    @field_validator("phone", "pincode")
    @classmethod
    def _digits_only(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned.replace("+", "").replace(" ", "").replace("-", "").isdigit():
            raise ValueError("must contain only digits")
        return cleaned


class OrderItem(BaseModel):
    product_id: str
    name: str
    price: int
    quantity: int
    image: str | None = None


class Order(BaseModel):
    id: str
    user_sub: str
    items: list[OrderItem]
    subtotal: int
    shipping_fee: int
    total: int
    address: Address
    status: OrderStatus
    razorpay_order_id: str
    razorpay_payment_id: str | None = None
    created_at: str
    updated_at: str


# --------------------------------------------------------------------------- #
# Payment request/response models
# --------------------------------------------------------------------------- #


class CreateOrderRequest(BaseModel):
    address: Address


class CreateOrderResponse(BaseModel):
    razorpay_order_id: str
    razorpay_key_id: str
    amount: int  # in paise (Razorpay unit)
    currency: Literal["INR"] = "INR"
    order_ref: str  # our internal pending order id


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    order_ref: str


# --------------------------------------------------------------------------- #
# Serialisation helpers
# --------------------------------------------------------------------------- #


def to_dynamo(value: object) -> object:
    """Recursively convert floats to ``Decimal`` for DynamoDB compatibility."""
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {k: to_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [to_dynamo(v) for v in value]
    return value


def from_dynamo(value: object) -> object:
    """Recursively convert DynamoDB ``Decimal`` values back to int/float."""
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    if isinstance(value, dict):
        return {k: from_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [from_dynamo(v) for v in value]
    return value
