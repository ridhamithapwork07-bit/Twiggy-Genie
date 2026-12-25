import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  MapPin,
  Search,
  ShoppingBag,
  Star,
  Tag,
} from "lucide-react";
import { extractErrorMessage, restaurantApi } from "../api/client";
import { DishCard } from "../components/DishCard";
import { FoodImage } from "../components/FoodImage";
import { useCart } from "../context/CartContext";
import type { Dish, Restaurant } from "../types";
import {
  formatPriceForTwo,
  getDishSection,
  getRestaurantImage,
  getRestaurantOffer,
} from "../utils/foodImages";

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { cart, addToCart, setDrawerOpen } = useCart();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [search, setSearch] = useState("");
  const [onlyCompatible, setOnlyCompatible] = useState(false);
  const [activeSection, setActiveSection] = useState("Recommended");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    restaurantApi
      .getMenu(id, {
        query: search || undefined,
        only_compatible: onlyCompatible || undefined,
      })
      .then((res) => {
        setRestaurant(res.restaurant);
        setDishes(res.dishes);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id, search, onlyCompatible]);

  const grouped = useMemo(() => {
    const map: Record<string, Dish[]> = { Recommended: [...dishes].sort((a, b) => b.rating - a.rating).slice(0, 6) };
    for (const d of dishes) {
      const sec = getDishSection(d.name, restaurant?.cuisine);
      if (!map[sec]) map[sec] = [];
      map[sec].push(d);
    }
    return map;
  }, [dishes, restaurant?.cuisine]);

  const sections = Object.keys(grouped).filter((k) => grouped[k].length > 0);
  const displayedDishes = grouped[activeSection] || dishes;

  if (loading && !restaurant) {
    return (
      <div className="flex items-center justify-center py-24 text-muted">
        <Loader2 className="w-5 h-5 animate-spin mr-2 text-coral" />
        Loading menu...
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="card-surface p-12 text-center space-y-3">
        <p className="text-rose-600 font-bold">{error || "Restaurant not found"}</p>
        <Link to="/discover" className="btn-secondary">
          Back to restaurants
        </Link>
      </div>
    );
  }

  const heroImage = getRestaurantImage(restaurant.cuisine, restaurant.id);
  const offer = getRestaurantOffer(restaurant.id, restaurant.price_band);
  const priceForTwo = formatPriceForTwo(restaurant.price_band, restaurant.avg_price);

  return (
    <div className="space-y-6">
      <Link
        to="/discover"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-navy"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to restaurants
      </Link>

      {/* Large Restaurant Cover Hero */}
      <section className="relative rounded-3xl overflow-hidden shadow-card-hover bg-navy min-h-[240px] sm:min-h-[280px] flex items-end">
        <FoodImage
          src={heroImage}
          alt={restaurant.name}
          className="absolute inset-0 w-full h-full animate-hero-zoom"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/95 via-navy/55 to-transparent" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4 text-white">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`pill-badge text-xs ${
                  restaurant.is_open ? "bg-emerald-500 text-white" : "bg-rose-600 text-white"
                }`}
              >
                {restaurant.is_open ? "Open Now" : "Closed"}
              </span>
              <span className="pill-badge bg-coral text-white text-xs">
                <Tag className="w-3 h-3" />
                {offer}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white">
              {restaurant.name}
            </h1>
            <p className="text-white/80 text-sm">
              {restaurant.cuisine} · {restaurant.open_hours} · {priceForTwo}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-sm pt-1">
              <span className="inline-flex items-center gap-1 bg-emerald-600 px-2.5 py-0.5 rounded-lg font-bold">
                <Star className="w-3.5 h-3.5 fill-white" />
                {restaurant.rating.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-1 text-white/90">
                <Clock className="w-4 h-4 text-coral" />
                {restaurant.eta_minutes} mins
              </span>
              <span className="inline-flex items-center gap-1 text-white/90">
                <MapPin className="w-4 h-4 text-coral" />
                {restaurant.city} ({restaurant.distance_km} km)
              </span>
            </div>
          </div>
        </div>
      </section>

      {!restaurant.is_open && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700 font-semibold">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          This restaurant is currently closed and cannot accept orders.
        </div>
      )}

      {/* Search + Safe Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search within menu..."
            className="input-field pl-10"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-navy bg-white border border-ivory-border rounded-xl px-4 py-2.5 cursor-pointer shadow-sm">
          <input
            type="checkbox"
            checked={onlyCompatible}
            onChange={(e) => setOnlyCompatible(e.target.checked)}
            className="accent-coral w-4 h-4"
          />
          Only safe for my profile
        </label>
      </div>

      {/* Menu Category Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-ivory-border">
        {sections.map((sec) => {
          const active = activeSection === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSection(sec)}
              className={`px-4 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? "border-coral text-coral"
                  : "border-transparent text-muted hover:text-navy"
              }`}
            >
              {sec} ({grouped[sec].length})
            </button>
          );
        })}
      </div>

      {/* Menu Dishes */}
      <div className="grid md:grid-cols-2 gap-4">
        {displayedDishes.map((d) => (
          <DishCard
            key={d.id}
            dish={d}
            cuisineFallback={restaurant.cuisine}
            variant="horizontal"
            disabled={!restaurant.is_open}
            onAdd={(dishId) => addToCart(dishId)}
          />
        ))}
      </div>

      {/* Sticky Floating Cart Bar */}
      {cart && cart.item_count > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-lg animate-fade-up">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="w-full bg-coral hover:bg-coral-hover text-white rounded-2xl shadow-card-hover px-5 py-3.5 flex items-center justify-between font-bold"
          >
            <span className="inline-flex items-center gap-2 text-sm">
              <ShoppingBag className="w-4 h-4" />
              {cart.item_count} item(s) · ₹{cart.total.toFixed(0)}
            </span>
            <span className="text-sm uppercase tracking-wider">View Cart →</span>
          </button>
        </div>
      )}
    </div>
  );
};
