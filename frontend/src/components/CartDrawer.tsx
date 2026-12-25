import React from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import { getDishImage } from "../utils/foodImages";
import { FoodImage } from "./FoodImage";

export const CartDrawer: React.FC = () => {
  const { cart, drawerOpen, setDrawerOpen, updateQuantity, clearCart } = useCart();
  const navigate = useNavigate();

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-navy/45 backdrop-blur-[2px] transition-opacity"
        onClick={() => setDrawerOpen(false)}
      />
      <aside className="relative w-full max-w-md bg-ivory border-l border-ivory-border h-full flex flex-col shadow-2xl animate-drawer-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-ivory-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-coral-light text-coral flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-navy leading-none">
                Your Order
              </h2>
              {cart && cart.item_count > 0 && (
                <p className="text-xs text-muted mt-0.5">
                  {cart.item_count} item(s) · {cart.restaurant_name}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="btn-ghost p-1.5"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!cart || cart.items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-20 h-20 rounded-full bg-peach/60 flex items-center justify-center mb-4">
              <ShoppingBag className="w-9 h-9 text-coral" />
            </div>
            <h3 className="font-display font-bold text-lg text-navy">
              Your cart is empty
            </h3>
            <p className="text-sm text-muted mt-1 max-w-xs">
              Explore delicious dishes near you or let Genie AI build a safe meal in seconds.
            </p>
            <div className="flex gap-2.5 mt-6">
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/discover");
                }}
                className="btn-secondary text-sm"
              >
                Browse Food
              </button>
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/genie");
                }}
                className="btn-primary text-sm"
              >
                Ask Genie AI
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  From {cart.restaurant_name}
                </p>
                <button
                  onClick={clearCart}
                  className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>

              {cart.requires_high_value_ack && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Orders over ₹2,000 require an extra confirmation step before placing.
                  </span>
                </div>
              )}

              <div className="space-y-3">
                {cart.items.map((item) => (
                  <div
                    key={item.cart_item_id}
                    className="bg-white border border-ivory-border rounded-2xl p-3 flex items-center gap-3 shadow-sm"
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-ivory-warm shrink-0 border border-ivory-border">
                      <FoodImage
                        src={getDishImage(item.name)}
                        alt={item.name}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-navy truncate">{item.name}</p>
                      <p className="text-xs text-muted mt-0.5 tabular-nums">
                        ₹{item.unit_price.toFixed(0)} each
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center gap-1 bg-ivory border border-ivory-border rounded-lg p-0.5">
                          <button
                            onClick={() => updateQuantity(item.cart_item_id, item.quantity - 1)}
                            className="p-1 hover:bg-peach/60 rounded text-navy"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold text-navy tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.cart_item_id, item.quantity + 1)}
                            className="p-1 hover:bg-peach/60 rounded text-navy"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="font-bold text-sm text-navy tabular-nums">
                          ₹{item.line_total.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bill Summary */}
              <div className="bg-white border border-ivory-border rounded-2xl p-4 space-y-2 text-sm shadow-sm">
                <p className="font-display font-bold text-navy text-xs uppercase tracking-wider pb-1">
                  Bill Details
                </p>
                <div className="flex justify-between text-muted">
                  <span>Item total</span>
                  <span className="tabular-nums text-charcoal">₹{cart.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Delivery fee</span>
                  <span className="tabular-nums text-charcoal">₹{cart.delivery_fee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Platform fee</span>
                  <span className="tabular-nums text-charcoal">₹{cart.platform_fee.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>GST (5%)</span>
                  <span className="tabular-nums text-charcoal">₹{cart.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-display font-extrabold text-navy pt-2.5 border-t border-ivory-border text-base">
                  <span>To Pay</span>
                  <span className="tabular-nums">₹{cart.total.toFixed(2)}</span>
                </div>
                <p className="text-xs text-emerald-700 font-medium pt-1">
                  Estimated delivery in {cart.eta_minutes} mins
                </p>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-ivory-border">
              <button
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/cart");
                }}
                className="btn-primary w-full py-3 text-base"
              >
                Proceed to Checkout · ₹{cart.total.toFixed(2)}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
