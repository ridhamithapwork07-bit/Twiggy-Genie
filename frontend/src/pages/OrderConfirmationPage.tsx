import React from "react";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, Clock, MapPin } from "lucide-react";
import { FoodImage } from "../components/FoodImage";
import type { Order } from "../types";
import { getRestaurantImage } from "../utils/foodImages";

export const OrderConfirmationPage: React.FC = () => {
  const location = useLocation();
  const order = (location.state as { order?: Order } | null)?.order;

  if (!order) {
    return (
      <div className="card-surface p-12 text-center max-w-lg mx-auto mt-10 space-y-4">
        <p className="font-display font-bold text-lg text-navy">
          No recent confirmation selected.
        </p>
        <Link to="/orders" className="btn-primary">
          View Order History
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto mt-6 card-surface overflow-hidden animate-fade-up">
      <div className="relative h-40 bg-navy">
        <FoodImage
          src={getRestaurantImage(undefined, order.restaurant_id)}
          alt={order.restaurant_name}
          className="w-full h-full opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/85 to-transparent" />
        <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-16 h-16 rounded-full bg-emerald-600 text-white border-4 border-white flex items-center justify-center shadow-card">
          <CheckCircle2 className="w-8 h-8" />
        </div>
      </div>

      <div className="pt-12 pb-8 px-7 text-center space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Order Placed Successfully
          </p>
          <h1 className="text-3xl font-display font-extrabold text-navy">
            {order.order_id}
          </h1>
          <p className="text-sm text-muted">
            Preparing at <strong className="text-navy">{order.restaurant_name}</strong>
          </p>
        </div>

        <div className="bg-ivory border border-ivory-border rounded-2xl p-4 text-left space-y-2.5 text-sm">
          <div className="flex items-center gap-2.5 text-charcoal">
            <Clock className="w-4 h-4 text-coral shrink-0" />
            Estimated arrival in <strong className="text-navy">{order.eta_minutes} minutes</strong>
          </div>
          <div className="flex items-center gap-2.5 text-charcoal">
            <MapPin className="w-4 h-4 text-coral shrink-0" />
            {order.delivery_address}
          </div>
          <div className="pt-2.5 border-t border-ivory-border flex justify-between font-display font-extrabold text-navy">
            <span>Total Paid</span>
            <span className="tabular-nums">₹{order.total.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link to={`/orders/${order.order_id}`} className="btn-primary px-6 py-3">
            Track Live Order
          </Link>
          <Link to="/dashboard" className="btn-secondary px-6 py-3">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
};
