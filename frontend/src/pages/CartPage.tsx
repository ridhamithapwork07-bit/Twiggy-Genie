import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { extractErrorMessage, orderApi } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useCart } from "../context/CartContext";
import type { OrderPreview } from "../types";
import { getDishImage } from "../utils/foodImages";

export const CartPage: React.FC = () => {
  const { cart, updateQuantity, clearCart, refreshCart, notify } = useCart();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [placing, setPlacing] = useState(false);

  const handlePreview = async () => {
    setLoadingPreview(true);
    try {
      const pv = await orderApi.preview();
      setPreview(pv);
      notify("Order validated & ready to confirm!", "success");
    } catch (err) {
      notify(extractErrorMessage(err), "error");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    if (preview.requires_high_value_ack && !highValueAck) {
      notify("Please acknowledge the high-value (>₹2,000) confirmation.", "error");
      return;
    }
    setPlacing(true);
    try {
      const order = await orderApi.place(preview.confirmation_id, highValueAck);
      await refreshCart();
      navigate("/order-confirmation", { state: { order } });
    } catch (err) {
      notify(extractErrorMessage(err), "error");
      setPreview(null);
    } finally {
      setPlacing(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="card-surface p-14 text-center space-y-4 max-w-lg mx-auto mt-8">
        <div className="w-20 h-20 rounded-full bg-peach/60 flex items-center justify-center mx-auto">
          <ShoppingBag className="w-9 h-9 text-coral" />
        </div>
        <h1 className="text-2xl font-display font-extrabold text-navy">Your cart is empty</h1>
        <p className="text-sm text-muted">
          Add delicious dishes from any restaurant or ask Genie AI to prepare your order.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/discover" className="btn-secondary">
            Browse Restaurants
          </Link>
          <Link to="/genie" className="btn-primary">
            Ask Genie AI
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-navy">Checkout</h1>
          <p className="text-sm text-muted mt-0.5 flex items-center gap-2">
            Ordering from <strong className="text-navy">{cart.restaurant_name}</strong>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <Clock className="w-3.5 h-3.5" />
              {cart.eta_minutes} mins
            </span>
          </p>
        </div>
        <button
          onClick={clearCart}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 hover:underline self-start"
        >
          <Trash2 className="w-4 h-4" />
          Clear Cart
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Items */}
        <div className="lg:col-span-7 space-y-3">
          {cart.items.map((item) => (
            <div
              key={item.cart_item_id}
              className="card-surface p-4 flex items-center gap-4 hover:shadow-card-hover transition-shadow"
            >
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-ivory-warm shrink-0 border border-ivory-border">
                <FoodImage src={getDishImage(item.name)} alt={item.name} className="w-full h-full" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-display font-bold text-navy truncate">{item.name}</h3>
                <p className="text-xs text-muted mt-0.5 tabular-nums">
                  ₹{item.unit_price.toFixed(0)} each · Spice {item.spice_level}/5
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    updateQuantity(item.cart_item_id, 0);
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:underline mt-1.5"
                >
                  Remove
                </button>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <div className="inline-flex items-center gap-1 bg-ivory border border-ivory-border rounded-lg p-0.5">
                  <button
                    onClick={() => {
                      setPreview(null);
                      updateQuantity(item.cart_item_id, item.quantity - 1);
                    }}
                    className="p-1.5 hover:bg-peach/70 rounded text-navy"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-navy tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => {
                      setPreview(null);
                      updateQuantity(item.cart_item_id, item.quantity + 1);
                    }}
                    className="p-1.5 hover:bg-peach/70 rounded text-navy"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="font-display font-extrabold text-sm text-navy tabular-nums">
                  ₹{item.line_total.toFixed(0)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Bill & Confirmation */}
        <div className="lg:col-span-5 card-surface p-6 space-y-5 h-fit lg:sticky lg:top-24">
          <h2 className="font-display font-bold text-lg text-navy">Bill Details</h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-muted">
              <span>Item Total</span>
              <span className="tabular-nums text-charcoal font-medium">
                ₹{cart.subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Delivery Fee</span>
              <span className="tabular-nums text-charcoal font-medium">
                ₹{cart.delivery_fee.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Platform Fee</span>
              <span className="tabular-nums text-charcoal font-medium">
                ₹{cart.platform_fee.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>GST (5%)</span>
              <span className="tabular-nums text-charcoal font-medium">
                ₹{cart.tax.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between font-display font-extrabold text-lg text-navy pt-3 border-t border-ivory-border">
              <span>To Pay</span>
              <span className="tabular-nums">₹{cart.total.toFixed(2)}</span>
            </div>
          </div>

          {!preview ? (
            <button
              onClick={handlePreview}
              disabled={loadingPreview}
              className="btn-primary w-full py-3.5 text-base"
            >
              {loadingPreview ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              Proceed to Checkout
            </button>
          ) : (
            <div className="space-y-3 pt-3 border-t border-ivory-border">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Diet, allergens &amp; kitchen verified
                </p>
                <p className="font-mono text-[11px] text-emerald-700">
                  Confirmation: {preview.confirmation_id}
                </p>
              </div>

              {preview.requires_high_value_ack && (
                <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={highValueAck}
                    onChange={(e) => setHighValueAck(e.target.checked)}
                    className="mt-0.5 accent-amber-600"
                  />
                  <span>
                    <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                    Order total exceeds ₹2,000. I confirm placing this high-value order.
                  </span>
                </label>
              )}

              <button
                onClick={handlePlaceOrder}
                disabled={placing}
                className="btn-primary w-full py-3.5 text-base"
              >
                {placing && <Loader2 className="w-4 h-4 animate-spin" />}
                Place Order · ₹{preview.total.toFixed(2)}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
