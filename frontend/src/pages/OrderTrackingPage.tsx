import React, { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  Home,
  Loader2,
  MapPin,
  Receipt,
  XCircle,
} from "lucide-react";
import { API_BASE, extractErrorMessage, getStoredToken, orderApi } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useCart } from "../context/CartContext";
import type { Order } from "../types";
import { getRestaurantImage } from "../utils/foodImages";

const STAGES = [
  { key: "PLACED", label: "Order Placed", icon: Receipt },
  { key: "ACCEPTED", label: "Accepted", icon: CheckCircle2 },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "OUT_FOR_DELIVERY", label: "On the Way", icon: Bike },
  { key: "DELIVERED", label: "Delivered", icon: Home },
];

export const OrderTrackingPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const { notify } = useCart();

  const [order, setOrder] = useState<Order | null>(
    (location.state as { order?: Order } | null)?.order || null
  );
  const [loading, setLoading] = useState(!order);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    orderApi
      .get(orderId)
      .then((data) => setOrder(data))
      .catch((err) => notify(extractErrorMessage(err), "error"))
      .finally(() => setLoading(false));

    const token = getStoredToken();
    if (!token) return;
    const es = new EventSource(
      `${API_BASE}/api/orders/${orderId}/stream?token=${encodeURIComponent(token)}`
    );
    es.addEventListener("status", (e) => {
      try {
        setOrder(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore parse error
      }
    });
    es.addEventListener("done", (e) => {
      try {
        setOrder(JSON.parse((e as MessageEvent).data));
      } catch {
        // ignore parse error
      }
      es.close();
    });
    es.onerror = () => es.close();
    return () => es.close();
  }, [orderId, notify]);

  const handleCancel = async () => {
    if (!order) return;
    if (!window.confirm("Cancel this order?")) return;
    setCancelling(true);
    try {
      const updated = await orderApi.cancel(order.order_id, "Cancelled by user");
      setOrder(updated);
      notify("Order cancelled.", "info");
    } catch (err) {
      notify(extractErrorMessage(err), "error");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted">
        <Loader2 className="w-5 h-5 animate-spin mr-2 text-coral" />
        Loading order status...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="card-surface p-10 text-center space-y-4">
        <p className="text-rose-600 font-bold">Order not found.</p>
        <Link to="/orders" className="btn-secondary">
          Order History
        </Link>
      </div>
    );
  }

  const canCancel = ["PLACED", "ACCEPTED", "PREPARING"].includes(order.status);
  const progressPct =
    order.stage_index >= 0 ? (order.stage_index / (STAGES.length - 1)) * 100 : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Orders
      </Link>

      <div className="card-surface overflow-hidden">
        {/* Top Restaurant Strip */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ivory-border">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-ivory-warm shrink-0 border border-ivory-border">
              <FoodImage
                src={getRestaurantImage(undefined, order.restaurant_id)}
                alt={order.restaurant_name}
                className="w-full h-full"
              />
            </div>
            <div>
              <p className="text-xs font-mono text-muted">{order.order_id}</p>
              <h1 className="text-2xl font-display font-extrabold text-navy">
                {order.restaurant_name}
              </h1>
              <p className="text-xs text-muted mt-0.5">
                {new Date(order.placed_at).toLocaleString()}
              </p>
            </div>
          </div>

          <span
            className={`pill-badge text-xs px-3.5 py-1.5 self-start sm:self-center ${
              order.status === "DELIVERED"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : order.status === "CANCELLED"
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : "bg-peach text-coral-dark border border-coral/30"
            }`}
          >
            {order.status.replace("_", " ")}
          </span>
        </div>

        <div className="p-6 space-y-6">
          {/* Status Timeline */}
          {order.status === "CANCELLED" ? (
            <div className="flex items-center gap-3 bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-700 text-sm font-medium">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>Order cancelled: {order.cancellation_reason || "Cancelled by user"}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative flex justify-between items-start">
                {/* Base Line */}
                <div className="absolute top-5 left-5 right-5 h-1 bg-ivory-border rounded-full" />
                {/* Active Line */}
                <div
                  className="absolute top-5 left-5 h-1 bg-coral rounded-full transition-all duration-700"
                  style={{ width: `calc(${progressPct}% - 1.25rem)` }}
                />

                {STAGES.map((st, idx) => {
                  const Icon = st.icon;
                  const done = order.stage_index >= idx;
                  const current = order.stage_index === idx;
                  return (
                    <div key={st.key} className="relative z-10 flex flex-col items-center text-center w-1/5 gap-2">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${
                          done
                            ? "bg-coral border-coral text-white shadow-soft"
                            : "bg-white border-ivory-border text-muted"
                        } ${current ? "ring-4 ring-peach" : ""}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <p
                        className={`text-[11px] font-bold leading-tight ${
                          done ? "text-navy" : "text-muted"
                        }`}
                      >
                        {st.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Meta Info */}
          <div className="grid sm:grid-cols-2 gap-3 pt-4 border-t border-ivory-border text-sm">
            <div className="flex items-center gap-2.5 bg-ivory rounded-xl p-3.5 border border-ivory-border">
              <Clock className="w-4 h-4 text-coral shrink-0" />
              <span className="text-charcoal">
                Estimated delivery: <strong className="text-navy">{order.eta_minutes} mins</strong>
              </span>
            </div>
            <div className="flex items-center gap-2.5 bg-ivory rounded-xl p-3.5 border border-ivory-border">
              <MapPin className="w-4 h-4 text-coral shrink-0" />
              <span className="text-charcoal truncate">{order.delivery_address}</span>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2 pt-4 border-t border-ivory-border text-sm">
            <h3 className="font-display font-bold text-navy mb-2">Order Summary</h3>
            {order.items.map((it) => (
              <div key={it.dish_id} className="flex justify-between text-charcoal">
                <span>
                  {it.quantity}× {it.dish_name}
                </span>
                <span className="tabular-nums font-semibold">₹{it.line_total.toFixed(0)}</span>
              </div>
            ))}
            <div className="flex justify-between font-display font-extrabold text-base text-navy pt-3 border-t border-ivory-border">
              <span>Total Paid</span>
              <span className="tabular-nums">₹{order.total.toFixed(2)}</span>
            </div>
          </div>

          {canCancel && (
            <div className="flex justify-end pt-1">
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="btn-secondary text-sm text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                {cancelling && <Loader2 className="w-4 h-4 animate-spin" />}
                Cancel Order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
