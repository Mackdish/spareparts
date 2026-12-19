export type Grade = "genuine" | "oem" | "budget";
export type Role = "customer" | "trade" | "admin";
export type OrderStatus = "awaiting_payment" | "received" | "confirmed" | "packed" | "dispatched" | "delivered" | "cancelled";
export type DeliveryMethod = "pickup" | "boda" | "outskirts" | "courier";
export type PaymentMethod = "mpesa" | "cod";
export type RequestStatus = "new" | "quoted" | "won" | "lost";

export interface Category { id: string; slug: string; name: string; description: string | null; image: string | null; sort_order: number }
export interface Brand { id: string; slug: string; name: string }
export interface Vehicle { id: string; make: string; model: string; year_from: number; year_to: number; engine: string; chassis_code: string }

export interface Product {
  id: string;
  slug: string;
  name: string;
  part_number: string;
  oem_numbers: string[];
  brand_id: string | null;
  category_id: string | null;
  grade: Grade;
  description: string | null;
  specs: Record<string, string>;
  price: number;
  trade_price: number | null; // only populated for trade/admin viewers
  compare_at_price: number | null;
  stock_qty: number;
  low_stock_threshold: number;
  images: string[];
  universal: boolean;
  warranty_months: number;
  popularity: number;
  frequently_bought: string[];
  fitment: string[]; // vehicle ids
  is_active: boolean;
  created_at: string;
}

export interface Catalog {
  categories: Category[];
  brands: Brand[];
  vehicles: Vehicle[];
  products: Product[];
}

/** The customer's selected vehicle ("My Garage"). Stored in a cookie so pages render fitment server-side. */
export interface GarageVehicle { vehicleId: string; make: string; model: string; year: number; engine: string; chassis: string }

export interface OrderItem { id?: string; product_id: string | null; name: string; part_number: string; unit_price: number; quantity: number; line_total: number }
export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  phone: string;
  email: string | null;
  delivery_method: DeliveryMethod;
  delivery_fee: number;
  county: string | null;
  town: string | null;
  landmark: string | null;
  payment_method: PaymentMethod;
  payment_status: "pending" | "paid" | "failed" | "refunded";
  status: OrderStatus;
  subtotal: number;
  discount: number;
  total: number;
  promo_code: string | null;
  notes: string | null;
  created_at: string;
  items: OrderItem[];
  history: { status: OrderStatus; at: string }[];
}

export interface PartRequest {
  id: string;
  make: string;
  model: string;
  year: number | null;
  chassis_number: string | null;
  description: string;
  photo_path: string | null;
  photo_url?: string | null;
  name: string;
  phone: string;
  email: string | null;
  status: RequestStatus;
  quoted_price: number | null;
  admin_notes: string | null;
  created_at: string;
}

export interface TradeApplication {
  id: string;
  user_id: string | null;
  business_name: string;
  contact_name: string;
  phone: string;
  email: string | null;
  location: string;
  kra_pin: string | null;
  business_type: string | null;
  monthly_volume: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface Profile { id: string; full_name: string | null; phone: string | null; email: string | null; role: Role; business_name: string | null; created_at: string }

export interface Viewer {
  userId: string | null;
  profile: Profile | null;
  isTrade: boolean;
  isAdmin: boolean;
  demo: boolean;
}
