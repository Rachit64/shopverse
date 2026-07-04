// Types mirroring the FastAPI backend response models.

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  images: string[];
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product_id: string;
  quantity: number;
  name: string;
  price: number;
  image: string | null;
  stock: number;
}

export interface CartView {
  items: CartItem[];
  subtotal: number;
  item_count: number;
}

export interface Address {
  full_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  image: string | null;
}

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export interface Order {
  id: string;
  user_sub: string;
  items: OrderItem[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  address: Address;
  status: OrderStatus;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateOrderResponse {
  razorpay_order_id: string;
  razorpay_key_id: string;
  amount: number;
  currency: "INR";
  order_ref: string;
}

export type ProductSort =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "rating"
  | "name";

export interface ProductFilters {
  q?: string;
  category?: string;
  min_price?: number;
  max_price?: number;
  sort?: ProductSort;
}
