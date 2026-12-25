import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Flame,
  Percent,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { orderApi, restaurantApi } from "../api/client";
import { DishCard } from "../components/DishCard";
import { FoodImage } from "../components/FoodImage";
import { RestaurantCard } from "../components/RestaurantCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { Dish, Order, Restaurant } from "../types";
import {
  FOOD_CATEGORIES,
  HERO_BANNER_IMAGE,
  getRestaurantImage,
  getRestaurantOffer,
} from "../utils/foodImages";

export const DashboardPage: React.FC = () => {
  const { user, selectedCity, selectedLocality, setLocation } = useAuth();
  const { addToCart } = useCart();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [popularDishes, setPopularDishes] = useState<Dish[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const city = selectedCity || user?.profile?.city || "Bengaluru";
  const locationLabel = selectedLocality ? `${selectedLocality}, ${city}` : city;

  useEffect(() => {
    setLoading(true);
    Promise.all([
      restaurantApi.search({
        city,
        locality: selectedLocality || undefined,
        max_distance_km: selectedLocality ? 15 : undefined,
        open_only: true,
        limit: 24,
      }),
      restaurantApi.popularDishes(city, 12),
      orderApi.list(),
    ])
      .then(([rRes, dRes, oRes]) => {
        setRestaurants(rRes.restaurants);
        setPopularDishes(dRes.dishes);
        setOrders(oRes);
      })
      .finally(() => setLoading(false));
  }, [city, selectedLocality]);

  const activeOrder = orders.find((o) => !["DELIVERED", "CANCELLED"].includes(o.status));
  const popularNearYou = restaurants.slice(0, 6);
  const topRated = [...restaurants].sort((a, b) => b.rating - a.rating).slice(0, 6);
  const trending = [...restaurants]
    .sort((a, b) => a.eta_minutes - b.eta_minutes)
    .slice(0, 4);
  const bestOffers = restaurants.slice(0, 4);
  const recommendedDishes = popularDishes.slice(0, 8);

  return (
    <div className="space-y-10 lg:space-y-12">
      {/* 1. Large Promotional Food Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden shadow-card-hover bg-navy min-h-[290px] sm:min-h-[340px] flex items-end lg:items-center">
        <FoodImage
          src={HERO_BANNER_IMAGE}
          alt="Freshly prepared Indian feast"
          className="absolute inset-0 w-full h-full animate-hero-zoom opacity-90"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/75 to-navy/25" />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill-badge bg-coral text-white px-3 py-1 text-xs shadow-sm">
              <Percent className="w-3.5 h-3.5" />
              40% OFF FIRST ORDER
            </span>
            <span className="pill-badge bg-white/15 backdrop-blur-sm text-white border border-white/25 px-3 py-1 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-skybrand" />
              {user?.profile?.diet.toUpperCase()} Guardrail On
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-extrabold text-white leading-[1.1]">
            Good food, warm spices, delivered in {locationLabel}.
          </h1>
          <p className="text-white/80 text-sm sm:text-base max-w-xl">
            Hot biryanis, crispy dosas, rich curries &amp; desserts from {restaurants.length} open restaurant{restaurants.length === 1 ? "" : "s"} serving {locationLabel}.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/discover" className="btn-primary px-6 py-3">
              Order Now
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/genie"
              className="inline-flex items-center gap-2 bg-white hover:bg-peach text-navy font-bold rounded-xl px-5 py-3 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-coral" />
              Ask Genie AI
            </Link>
          </div>
        </div>
      </section>

      {/* Active Order Live Strip */}
      {activeOrder && (
        <Link
          to={`/orders/${activeOrder.order_id}`}
          className="card-surface p-4 sm:p-5 border-coral/40 bg-coral-light/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-card-hover transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-coral text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-coral">
                Live Order · {activeOrder.status.replace("_", " ")}
              </p>
              <p className="font-display font-bold text-navy">
                {activeOrder.restaurant_name} · {activeOrder.order_id}
              </p>
              <p className="text-xs text-muted">
                Arriving in {activeOrder.eta_minutes} mins · ₹{activeOrder.total.toFixed(0)}
              </p>
            </div>
          </div>
          <span className="btn-primary text-sm self-start sm:self-center">Track Live</span>
        </Link>
      )}

      {/* 2. What's on your mind? (Food Category Carousel with real thumbnails) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-navy">
              What's on your mind?
            </h2>
            <p className="text-sm text-muted">Pick a craving to jump straight in</p>
          </div>
          <Link
            to="/discover"
            className="text-sm font-bold text-coral hover:underline inline-flex items-center gap-1"
          >
            All categories <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 lg:mx-0 lg:px-0">
          {FOOD_CATEGORIES.map((cat) => {
            const target = cat.cuisineFilter
              ? `/discover?cuisine=${encodeURIComponent(cat.cuisineFilter)}`
              : `/discover?q=${encodeURIComponent(cat.queryFilter || cat.label)}`;
            return (
              <Link
                key={cat.id}
                to={target}
                className="group flex flex-col items-center gap-2 shrink-0 w-24 sm:w-28"
              >
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-white shadow-card group-hover:border-coral group-hover:shadow-card-hover transition-all duration-300 bg-ivory-warm">
                  <FoodImage
                    src={cat.image}
                    alt={cat.label}
                    className="w-full h-full group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <span className="text-xs sm:text-sm font-bold text-navy group-hover:text-coral transition-colors text-center leading-tight">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Popular Near You */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-navy">
              Popular near you
            </h2>
            <p className="text-sm text-muted">Most-loved open kitchens serving {locationLabel}</p>
          </div>
          <Link
            to="/discover"
            className="text-sm font-bold text-coral hover:underline inline-flex items-center gap-1"
          >
            See all <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-surface h-64 animate-pulse bg-white" />
            ))}
          </div>
        ) : popularNearYou.length === 0 ? (
          <div className="card-surface p-10 text-center space-y-3">
            <p className="font-display font-bold text-lg text-navy">
              No outlets currently deliver within 15 km of {locationLabel}
            </p>
            <p className="text-sm text-muted">
              Try expanding your search to all of {city}.
            </p>
            <button
              type="button"
              onClick={() => setLocation(city, "")}
              className="btn-primary text-sm"
            >
              Show all {city} restaurants
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularNearYou.map((r) => (
              <RestaurantCard key={r.id} restaurant={r} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Best Offers For You */}
      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-display font-extrabold text-navy">
            Best offers for you
          </h2>
          <p className="text-sm text-muted">Hand-picked deals from open kitchens right now</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {bestOffers.map((r) => (
            <Link
              key={`offer-${r.id}`}
              to={`/restaurants/${r.id}`}
              className="group relative rounded-2xl overflow-hidden aspect-[4/3] shadow-card hover:shadow-card-hover transition-all"
            >
              <FoodImage
                src={getRestaurantImage(r.cuisine, r.id)}
                alt={r.name}
                className="w-full h-full group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/35 to-transparent p-4 flex flex-col justify-end text-white">
                <span className="pill-badge bg-coral text-white w-fit text-[10px] mb-1.5">
                  <Tag className="w-3 h-3" />
                  {getRestaurantOffer(r.id, r.price_band)}
                </span>
                <p className="font-display font-bold text-base leading-tight">{r.name}</p>
                <p className="text-xs text-white/80">
                  {r.cuisine} · {r.eta_minutes} mins
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Recommended Dishes (safe for user profile) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-navy">
              Recommended dishes
            </h2>
            <p className="text-sm text-muted">
              Filtered for your{" "}
              <strong className="text-emerald-700 uppercase">{user?.profile?.diet}</strong>{" "}
              preference
              {user?.profile?.allergens?.length
                ? ` · excluding ${user.profile.allergens.join(", ")}`
                : ""}
            </p>
          </div>
          <Link to="/genie" className="text-sm font-bold text-coral hover:underline inline-flex items-center gap-1">
            Personalize with Genie <Sparkles className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommendedDishes.map((d) => (
            <DishCard key={d.id} dish={d} onAdd={(id) => addToCart(id)} />
          ))}
        </div>
      </section>

      {/* 6. Top-Rated Restaurants */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-display font-extrabold text-navy">
              Top-rated restaurants
            </h2>
            <p className="text-sm text-muted">Highest guest ratings in {city}</p>
          </div>
          <Link
            to="/discover?rating=4.3"
            className="text-sm font-bold text-coral hover:underline inline-flex items-center gap-1"
          >
            View top rated <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {topRated.map((r) => (
            <RestaurantCard key={`top-${r.id}`} restaurant={r} />
          ))}
        </div>
      </section>

      {/* 7. Trending This Week + Fast Delivery */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-coral" />
          <h2 className="text-2xl font-display font-extrabold text-navy">
            Trending this week
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {trending.map((r) => (
            <RestaurantCard key={`trend-${r.id}`} restaurant={r} compact />
          ))}
        </div>
      </section>

      {/* 8. Previously Ordered */}
      {orders.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-display font-extrabold text-navy">
              Previously ordered
            </h2>
            <Link to="/orders" className="text-sm font-bold text-coral hover:underline">
              All orders
            </Link>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {orders.slice(0, 2).map((o) => (
              <Link
                key={o.order_id}
                to={`/orders/${o.order_id}`}
                className="card-surface p-4 flex items-center gap-4 hover:shadow-card-hover transition-all"
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-ivory-warm">
                  <FoodImage
                    src={getRestaurantImage(undefined, o.restaurant_id)}
                    alt={o.restaurant_name}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-bold text-navy truncate">{o.restaurant_name}</p>
                  <p className="text-xs text-muted truncate mt-0.5">
                    {o.items.map((i) => `${i.quantity}× ${i.dish_name}`).join(", ")}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="font-bold text-sm text-navy tabular-nums">
                      ₹{o.total.toFixed(0)}
                    </span>
                    <span
                      className={`pill-badge text-[10px] ${
                        o.status === "DELIVERED"
                          ? "bg-emerald-50 text-emerald-700"
                          : o.status === "CANCELLED"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-peach text-coral-dark"
                      }`}
                    >
                      {o.status.replace("_", " ")}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 9. Exclusive Food Deals & Genie Banner */}
      <section className="rounded-3xl bg-navy text-white p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-card-hover">
        <div className="space-y-2 max-w-xl">
          <span className="pill-badge bg-skybrand/20 text-skybrand text-xs">
            EXCLUSIVE FOOD DEALS
          </span>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
            Not sure what to eat tonight?
          </h2>
          <p className="text-white/75 text-sm sm:text-base">
            Tell Genie AI your budget, spice level, and delivery window — it builds a safe cart with the best matching dishes.
          </p>
        </div>
        <Link to="/genie" className="btn-primary px-7 py-3.5 text-base shrink-0 self-start md:self-center">
          <Sparkles className="w-4 h-4" />
          Open Genie Assistant
        </Link>
      </section>
    </div>
  );
};
