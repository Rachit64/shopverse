"""Cart hydration and price calculation shared by the cart and payment routers.

Cart rows persist only ``product_id`` + ``quantity``; live product data (price,
name, image, stock) is hydrated on read so totals are always current and never
trust client-supplied prices.
"""
from __future__ import annotations

from app.db import dynamo
from app.db.models import CartItem, CartView

FREE_SHIPPING_THRESHOLD = 500  # INR
FLAT_SHIPPING_FEE = 40  # INR


def hydrate_cart(sub: str) -> list[CartItem]:
    rows = dynamo.get_cart_items(sub)
    items: list[CartItem] = []
    for row in rows:
        product = dynamo.get_product(row["product_id"])
        if product is None:
            # Product was removed; drop the stale cart line.
            dynamo.delete_cart_item(sub, row["product_id"])
            continue
        images = product.get("images") or []
        items.append(
            CartItem(
                product_id=product["id"],
                quantity=int(row["quantity"]),
                name=product["name"],
                price=int(product["price"]),
                image=images[0] if images else None,
                stock=int(product["stock"]),
            )
        )
    items.sort(key=lambda i: i.name.lower())
    return items


def cart_subtotal(items: list[CartItem]) -> int:
    return sum(i.price * i.quantity for i in items)


def shipping_fee(subtotal: int) -> int:
    if subtotal == 0 or subtotal >= FREE_SHIPPING_THRESHOLD:
        return 0
    return FLAT_SHIPPING_FEE


def build_cart_view(sub: str) -> CartView:
    items = hydrate_cart(sub)
    subtotal = cart_subtotal(items)
    return CartView(
        items=items,
        subtotal=subtotal,
        item_count=sum(i.quantity for i in items),
    )
