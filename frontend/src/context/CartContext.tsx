import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cartApi, extractErrorMessage } from "../api/client";
import type { Cart } from "../types";
import { useAuth } from "./AuthContext";

interface ToastMsg {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}

interface CartContextValue {
  cart: Cart | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (dishId: string, quantity?: number, replaceRestaurant?: boolean) => Promise<boolean>;
  updateQuantity: (cartItemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  toasts: ToastMsg[];
  notify: (text: string, type?: "success" | "error" | "info") => void;
  dismissToast: (id: number) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const notify = useCallback((text: string, type: "success" | "error" | "info" = "info") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(null);
      return;
    }
    try {
      const data = await cartApi.get();
      setCart(data);
    } catch {
      // ignore initial cart load error
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = async (dishId: string, quantity = 1, replaceRestaurant = false) => {
    try {
      const data = await cartApi.add(dishId, quantity, replaceRestaurant);
      setCart(data);
      notify("Added to cart", "success");
      return true;
    } catch (err: any) {
      const code = err?.response?.data?.detail?.code;
      if (code === "DIFFERENT_RESTAURANT" && !replaceRestaurant) {
        const ok = window.confirm(
          `${extractErrorMessage(err)}\n\nReplace your current cart with this item?`
        );
        if (ok) {
          return addToCart(dishId, quantity, true);
        }
        return false;
      }
      notify(extractErrorMessage(err), "error");
      return false;
    }
  };

  const updateQuantity = async (cartItemId: string, quantity: number) => {
    try {
      const data = await cartApi.update(cartItemId, quantity);
      setCart(data);
    } catch (err) {
      notify(extractErrorMessage(err), "error");
    }
  };

  const clearCart = async () => {
    try {
      const data = await cartApi.clear();
      setCart(data);
      notify("Cart cleared", "info");
    } catch (err) {
      notify(extractErrorMessage(err), "error");
    }
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        drawerOpen,
        setDrawerOpen,
        refreshCart,
        addToCart,
        updateQuantity,
        clearCart,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
