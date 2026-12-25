export type DietType = "veg" | "nonveg" | "jain" | "eggetarian";

export interface UserProfile {
  address: string;
  city: string;
  lat?: number | null;
  lng?: number | null;
  diet: DietType;
  allergens: string[];
  default_budget: number;
  onboarding_completed: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  is_eval_user?: boolean;
  created_at: string;
  profile: UserProfile;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  nearest_locality?: string | null;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  eta_minutes: number;
  distance_km: number;
  veg_dish_count: number;
  jain_dish_count: number;
  min_price?: number | null;
  avg_price?: number | null;
  safety_flagged?: boolean;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  restaurant_name?: string | null;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
  eta_minutes?: number | null;
  compatible_with_profile: boolean;
  restriction_reason?: string | null;
}

export interface CartItem {
  cart_item_id: string;
  dish_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  quantity: number;
  unit_price: number;
  line_total: number;
  prep_minutes: number;
}

export interface Cart {
  cart_id?: string | null;
  restaurant_id?: string | null;
  restaurant_name?: string | null;
  restaurant_is_open?: boolean | null;
  item_count: number;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  tax: number;
  total: number;
  eta_minutes: number;
  requires_high_value_ack: boolean;
}

export interface OrderPreview {
  confirmation_id: string;
  expires_at: string;
  restaurant_id: string;
  restaurant_name: string;
  delivery_address: string;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  tax: number;
  total: number;
  eta_minutes: number;
  requires_high_value_ack: boolean;
  diet_verified: boolean;
  allergens_verified: boolean;
  message: string;
}

export interface OrderItem {
  dish_id: string;
  dish_name: string;
  veg_type: string;
  spice_level: number;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  order_id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  tax: number;
  total: number;
  eta_minutes: number;
  delivery_address: string;
  city: string;
  cancellation_reason?: string | null;
  placed_at: string;
  updated_at: string;
  delivered_at?: string | null;
  stage_index: number;
  stages: string[];
  items: OrderItem[];
}

export interface ToolTrace {
  tool: string;
  arguments: Record<string, unknown>;
  status: "ok" | "error" | "blocked";
  summary: string;
  latency_ms: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tool_trace?: ToolTrace[];
  restaurants?: Restaurant[];
  dishes?: Dish[];
  cart?: Cart | null;
  preview?: OrderPreview | null;
  order?: Order | null;
  mode?: string;
}

export interface LocalityOption {
  name: string;
  lat: number;
  lng: number;
}

export interface OfferRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  is_open: boolean;
}

export interface Offer {
  id: string;
  code: string;
  title: string;
  description: string;
  discount_type: "percent" | "flat" | "free_delivery";
  discount_value: number;
  max_discount: number;
  min_order: number;
  valid_from: string;
  valid_until: string;
  eligible_cuisines: string[];
  eligible_cities: string[];
  status: "active" | "expired" | "unavailable";
  image: string;
  conditions: string[];
  source: string;
  eligible_for_city: boolean;
  eligible_restaurants: OfferRestaurant[];
  eligible_restaurant_count: number;
}

export interface CouponValidationResult {
  valid: boolean;
  code: string;
  title: string;
  discount_type: "percent" | "flat" | "free_delivery";
  discount_amount: number;
  message: string;
}
