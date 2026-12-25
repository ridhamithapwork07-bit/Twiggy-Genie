import axios from "axios";
import type {
  Cart,
  CouponValidationResult,
  DietType,
  Dish,
  LocalityOption,
  Offer,
  Order,
  OrderPreview,
  Restaurant,
  User,
} from "../types";

const RAW_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  (import.meta.env.VITE_API_URL as string | undefined) ||
  "";

export const API_BASE = RAW_API_BASE.trim()
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

if (import.meta.env.PROD && !API_BASE) {
  console.warn(
    "[Twiggy Genie] VITE_API_BASE_URL is not configured. Set it in Netlify Site Settings -> Environment variables to your deployed FastAPI backend URL."
  );
}
const TOKEN_KEY = "twiggy_genie_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data;
    const detail = data && typeof data === "object" ? (data as { detail?: unknown }).detail : undefined;

    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (first && typeof first === "object" && "msg" in first) {
        return String((first as { msg: string }).msg);
      }
    }
    if (detail && typeof detail === "object" && "message" in detail) {
      return String((detail as { message: string }).message);
    }

    if (import.meta.env.PROD && !API_BASE && (status === 404 || status === 405)) {
      return "Backend API URL is not configured. Set VITE_API_BASE_URL in Netlify Site Settings -> Environment variables to your deployed FastAPI backend URL, then redeploy.";
    }
    if (typeof data === "string" && data.includes("<!doctype html")) {
      return "API request hit the frontend host instead of FastAPI. Verify VITE_API_BASE_URL in Netlify.";
    }
    return err.message || "Request failed";
  }
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred.";
}

export const authApi = {
  register: async (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: DietType;
    allergens: string[];
    default_budget: number;
  }) => {
    const { data } = await api.post<{ token: string; user: User }>("/api/auth/register", payload);
    return data;
  },
  login: async (payload: { email: string; password: string }) => {
    const { data } = await api.post<{ token: string; user: User }>("/api/auth/login", payload);
    return data;
  },
  logout: async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // ignore logout network errors
    }
  },
  me: async () => {
    const { data } = await api.get<User>("/api/auth/me");
    return data;
  },
  updateProfile: async (payload: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
    diet?: DietType;
    allergens?: string[];
    default_budget?: number;
    onboarding_completed?: boolean;
  }) => {
    const { data } = await api.put<User>("/api/profile", payload);
    return data;
  },
};

export const metaApi = {
  filters: async () => {
    const { data } = await api.get<{
      cities: string[];
      cuisines: string[];
      allergens: string[];
      diets: string[];
    }>("/api/meta/filters");
    return data;
  },
  locations: async () => {
    const { data } = await api.get<{
      cities: string[];
      localities: Record<string, LocalityOption[]>;
      default_delivery_radius_km: number;
      dataset_has_locality: boolean;
      note: string;
    }>("/api/meta/locations");
    return data;
  },
};

export const offersApi = {
  list: async (city?: string) => {
    const { data } = await api.get<{
      data_note: string;
      city_filter?: string | null;
      offers: Offer[];
    }>("/api/offers", { params: { city: city || undefined } });
    return data;
  },
  validate: async (payload: {
    code: string;
    subtotal: number;
    restaurant_id?: string;
    city?: string;
  }) => {
    const { data } = await api.post<CouponValidationResult>("/api/offers/validate", payload);
    return data;
  },
};

export const restaurantApi = {
  search: async (params: Record<string, string | number | boolean | undefined>) => {
    const { data } = await api.get<{
      count: number;
      total_matching: number;
      city_filter?: string | null;
      locality_filter?: string | null;
      max_distance_km?: number | null;
      coverage_mode?: string;
      restaurants: Restaurant[];
    }>("/api/restaurants", { params });
    return data;
  },
  getMenu: async (
    restaurantId: string,
    params?: Record<string, string | number | boolean | undefined>
  ) => {
    const { data } = await api.get<{
      restaurant: Restaurant;
      applied_allergen_exclusions: string[];
      dish_count: number;
      dishes: Dish[];
    }>(`/api/restaurants/${restaurantId}/menu`, { params });
    return data;
  },
  popularDishes: async (city?: string, limit = 8) => {
    const { data } = await api.get<{ city: string; dishes: Dish[] }>("/api/dishes/popular", {
      params: { city, limit },
    });
    return data;
  },
};

export const cartApi = {
  get: async () => {
    const { data } = await api.get<Cart>("/api/cart");
    return data;
  },
  add: async (dishId: string, quantity = 1, replaceRestaurant = false) => {
    const { data } = await api.post<Cart>("/api/cart/items", {
      dish_id: dishId,
      quantity,
      replace_restaurant: replaceRestaurant,
    });
    return data;
  },
  update: async (cartItemId: string, quantity: number) => {
    const { data } = await api.patch<Cart>(`/api/cart/items/${cartItemId}`, { quantity });
    return data;
  },
  remove: async (cartItemId: string) => {
    const { data } = await api.delete<Cart>(`/api/cart/items/${cartItemId}`);
    return data;
  },
  clear: async () => {
    const { data } = await api.delete<Cart>("/api/cart");
    return data;
  },
};

export const orderApi = {
  list: async () => {
    const { data } = await api.get<{ orders: Order[] }>("/api/orders");
    return data.orders;
  },
  get: async (orderId: string) => {
    const { data } = await api.get<Order>(`/api/orders/${orderId}`);
    return data;
  },
  preview: async () => {
    const { data } = await api.post<OrderPreview>("/api/orders/preview");
    return data;
  },
  place: async (confirmationId: string, confirmHighValue = false) => {
    const { data } = await api.post<Order>("/api/orders/place", {
      confirmation_id: confirmationId,
      confirm_high_value: confirmHighValue,
    });
    return data;
  },
  cancel: async (orderId: string, reason = "Cancelled by user") => {
    const { data } = await api.post<Order>(`/api/orders/${orderId}/cancel`, { reason });
    return data;
  },
};

export const chatApi = {
  conversations: async () => {
    const { data } = await api.get<{
      conversations: { id: string; title: string; created_at: string; updated_at: string }[];
    }>("/api/conversations");
    return data.conversations;
  },
  getConversation: async (id: string) => {
    const { data } = await api.get<{
      id: string;
      title: string;
      messages: Array<{
        id: string;
        role: "user" | "assistant";
        content: string;
        tool_trace?: any[];
        ui_payload?: Record<string, any>;
        created_at: string;
      }>;
    }>(`/api/conversations/${id}`);
    return data;
  },
  sendStream: async (
    payload: { message: string; conversation_id?: string | null; confirm_high_value?: boolean },
    handlers: {
      onMeta?: (data: { conversation_id: string; message_id: string; mode: string }) => void;
      onTool?: (data: any) => void;
      onToken?: (text: string) => void;
      onPayload?: (data: any) => void;
      onDone?: (data: { conversation_id: string; message_id: string }) => void;
    }
  ) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}/api/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.body) {
      throw new Error(`Chat request failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() || "";

      for (const block of blocks) {
        const lines = block.split("\n");
        let eventType = "message";
        let dataStr = "";
        for (const line of lines) {
          if (line.startsWith("event:")) eventType = line.slice(6).trim();
          else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        const parsed = JSON.parse(dataStr);
        if (eventType === "meta") handlers.onMeta?.(parsed);
        else if (eventType === "tool") handlers.onTool?.(parsed);
        else if (eventType === "token") handlers.onToken?.(parsed.text || "");
        else if (eventType === "payload") handlers.onPayload?.(parsed);
        else if (eventType === "done") handlers.onDone?.(parsed);
      }
    }
  },
};
