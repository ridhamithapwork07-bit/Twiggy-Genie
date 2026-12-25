import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, ReceiptText, RotateCcw } from "lucide-react";
import { orderApi } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useCart } from "../context/CartContext";
import type { Order } from "../types";
import { getRestaurantImage } from "../utils/foodImages";

export const OrderHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const { addToCart, notify } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    orderApi
      .list()
      .then(setOrders)
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = async (order: Order) => {
    if (!order.items.length) return;
    const first = order.items[0];
    const ok = await addToCart(first.dish_id, first.quantity, true);
    if (ok) {
      notify(`Added ${first.dish_name} to your cart!`, "success");
      navigate("/cart");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-display font-extrabold text-navy">My Orders</h1>
        <p className="text-sm text-muted mt-0.5">
          Track active deliveries or reorder your past favourites.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-coral" />
          Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="card-surface p-14 text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-peach/60 flex items-center justify-center mx-auto">
            <ReceiptText className="w-7 h-7 text-coral" />
          </div>
          <p className="font-display font-bold text-lg text-navy">No orders yet</p>
          <p className="text-sm text-muted">Your past and active orders will appear here.</p>
          <Link to="/discover" className="btn-primary mt-2">
            Explore Restaurants
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div
              key={o.order_id}
              className="card-surface p-5 flex flex-col sm:flex-row gap-4 hover:shadow-card-hover transition-shadow"
            >
              <Link
                to={`/orders/${o.order_id}`}
                className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-ivory-warm shrink-0 border border-ivory-border"
              >
                <FoodImage
                  src={getRestaurantImage(undefined, o.restaurant_id)}
                  alt={o.restaurant_name}
                  className="w-full h-full hover:scale-105 transition-transform duration-300"
                />
              </Link>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/orders/${o.order_id}`}
                      className="font-display font-bold text-lg text-navy hover:text-coral transition-colors truncate block"
                    >
                      {o.restaurant_name}
                    </Link>
                    <p className="text-xs text-muted font-mono">
                      {o.order_id} · {new Date(o.placed_at).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`pill-badge shrink-0 text-[11px] ${
                      o.status === "DELIVERED"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : o.status === "CANCELLED"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-peach text-coral-dark border border-coral/30"
                    }`}
                  >
                    {o.status.replace("_", " ")}
                  </span>
                </div>

                <p className="text-sm text-charcoal/85 truncate">
                  {o.items.map((i) => `${i.quantity}× ${i.dish_name}`).join(", ")}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ivory-border">
                  <span className="font-display font-extrabold text-base text-navy tabular-nums">
                    ₹{o.total.toFixed(2)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link to={`/orders/${o.order_id}`} className="btn-secondary text-xs py-2 px-3.5">
                      View Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleReorder(o)}
                      className="btn-primary text-xs py-2 px-3.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reorder
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
