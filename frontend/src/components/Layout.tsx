import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Compass,
  Home,
  MapPin,
  Percent,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { metaApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { LocalityOption } from "../types";
import { CartDrawer } from "./CartDrawer";

const FALLBACK_CITIES = ["Bengaluru", "Chennai", "Hyderabad", "Mumbai", "Delhi", "Pune"];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, selectedCity, selectedLocality, setLocation } = useAuth();
  const { cart, setDrawerOpen, toasts, dismissToast, notify } = useCart();
  const navigate = useNavigate();

  const [locOpen, setLocOpen] = useState(false);
  const [cities, setCities] = useState<string[]>(FALLBACK_CITIES);
  const [localitiesMap, setLocalitiesMap] = useState<Record<string, LocalityOption[]>>({});
  const [pendingCity, setPendingCity] = useState(selectedCity);
  const [locNote, setLocNote] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    metaApi
      .locations()
      .then((res) => {
        if (res.cities?.length) setCities(res.cities);
        setLocalitiesMap(res.localities || {});
        setLocNote(res.note || "");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setPendingCity(selectedCity);
  }, [selectedCity]);

  const activeLocalities = localitiesMap[pendingCity] || [];

  const handleCityOnly = async (city: string) => {
    setPendingCity(city);
    setLocOpen(false);
    try {
      await setLocation(city, "");
      notify(`Delivery location set to ${city}`, "success");
    } catch {
      notify("Could not update city", "error");
    }
  };

  const handleLocalitySelect = async (city: string, loc: LocalityOption) => {
    setLocOpen(false);
    try {
      await setLocation(city, loc.name, { lat: loc.lat, lng: loc.lng });
      notify(`Delivering to ${loc.name}, ${city}`, "success");
    } catch {
      notify("Could not update locality", "error");
    }
  };

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  const initials = (user?.name || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-ivory text-charcoal flex flex-col">
      {/* Top Food Commerce Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-ivory-border shadow-nav">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 lg:h-[72px] flex items-center justify-between gap-3 lg:gap-5">
          {/* Brand + Delivery Location */}
          <div className="flex items-center gap-3 lg:gap-5 shrink-0">
            <Link to="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-coral flex items-center justify-center shadow-soft group-hover:scale-105 transition-transform">
                <UtensilsCrossed className="w-5 h-5 text-white" />
              </div>
              <div className="hidden sm:block leading-none">
                <p className="font-display font-extrabold text-lg text-navy tracking-tight">
                  Twiggy <span className="text-coral">Genie</span>
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted mt-0.5">
                  Fresh Delivery
                </p>
              </div>
            </Link>

            {/* City + Locality Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setPendingCity(selectedCity);
                  setLocOpen((o) => !o);
                }}
                className="flex items-center gap-1.5 text-left px-2.5 py-1.5 rounded-xl hover:bg-ivory-warm transition-colors"
                aria-label="Select delivery location"
              >
                <MapPin className="w-4 h-4 text-coral shrink-0" />
                <div className="leading-tight">
                  <span className="hidden md:block text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Deliver to
                  </span>
                  <span className="flex items-center gap-1 text-sm font-bold text-navy max-w-[165px] truncate">
                    {selectedLocality ? `${selectedLocality}, ${selectedCity}` : selectedCity}
                    <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
                  </span>
                </div>
              </button>

              {locOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setLocOpen(false)}
                  />
                  <div className="absolute left-0 top-full mt-2 w-[310px] sm:w-[420px] bg-white border border-ivory-border rounded-2xl shadow-card-hover p-4 z-40 space-y-3.5 animate-fade-up">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display font-bold text-sm text-navy">
                          Choose delivery location
                        </p>
                        <p className="text-[11px] text-muted">
                          Select a city and optional locality
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLocOpen(false)}
                        className="p-1 rounded-lg hover:bg-ivory-warm text-muted"
                        aria-label="Close location selector"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Cities */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1.5">
                        City
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {cities.map((c) => {
                          const active = c === pendingCity;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setPendingCity(c)}
                              className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                active
                                  ? "bg-coral text-white border-coral shadow-sm"
                                  : "bg-ivory border-ivory-border text-navy hover:border-coral/40"
                              }`}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Localities in selected city */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          Locality in {pendingCity}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCityOnly(pendingCity)}
                          className={`text-[11px] font-bold hover:underline ${
                            selectedCity === pendingCity && !selectedLocality
                              ? "text-coral"
                              : "text-navy"
                          }`}
                        >
                          All of {pendingCity}
                        </button>
                      </div>
                      {activeLocalities.length === 0 ? (
                        <p className="text-xs text-muted bg-ivory rounded-xl p-2.5">
                          City-level filtering available for {pendingCity}.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                          {activeLocalities.map((loc) => {
                            const isSelected =
                              selectedCity === pendingCity && selectedLocality === loc.name;
                            return (
                              <button
                                key={loc.name}
                                type="button"
                                onClick={() => handleLocalitySelect(pendingCity, loc)}
                                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border text-left transition-colors ${
                                  isSelected
                                    ? "bg-coral-light border-coral text-coral-dark"
                                    : "bg-white border-ivory-border text-charcoal hover:bg-ivory-warm"
                                }`}
                              >
                                <MapPin className="w-3 h-3 text-coral shrink-0" />
                                <span className="truncate">{loc.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {locNote && (
                      <p className="text-[10px] text-muted leading-snug pt-2 border-t border-ivory-border">
                        {locNote}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Search Bar (Desktop) */}
          <form
            onSubmit={handleHeaderSearch}
            className="hidden md:flex flex-1 max-w-md relative"
          >
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search dishes or kitchens in ${selectedCity}`}
              className="w-full bg-ivory border border-ivory-border rounded-xl pl-10 pr-4 py-2 text-sm text-charcoal placeholder-muted focus:outline-none focus:bg-white focus:border-coral focus:ring-2 focus:ring-coral/20 transition-all"
            />
          </form>

          {/* Right Navigation Actions */}
          <nav className="flex items-center gap-1 lg:gap-2 shrink-0">
            <NavLink
              to="/offers"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-coral-light text-coral"
                    : "text-charcoal/85 hover:text-coral hover:bg-coral-light"
                }`
              }
            >
              <Percent className="w-4 h-4 text-coral" />
              <span className="hidden sm:inline">Offers</span>
            </NavLink>

            <NavLink
              to="/genie"
              className={({ isActive }) =>
                `hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-coral text-white shadow-soft"
                    : "bg-peach/70 text-navy hover:bg-peach"
                }`
              }
            >
              <Sparkles className="w-4 h-4" />
              Genie AI
            </NavLink>

            <NavLink
              to="/orders"
              className={({ isActive }) =>
                `hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? "text-coral bg-coral-light"
                    : "text-charcoal/85 hover:text-navy hover:bg-ivory-warm"
                }`
              }
            >
              <ReceiptText className="w-4 h-4" />
              Orders
            </NavLink>

            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-colors ${
                  isActive
                    ? "border-coral bg-coral-light text-navy"
                    : "border-ivory-border hover:border-coral/50 bg-white text-navy"
                }`
              }
              title="Profile & Preferences"
            >
              <span className="w-7 h-7 rounded-full bg-navy text-white text-xs font-bold flex items-center justify-center">
                {initials}
              </span>
              <span className="hidden xl:inline text-sm font-semibold max-w-[90px] truncate">
                {user?.name?.split(" ")[0] || "Account"}
              </span>
            </NavLink>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative inline-flex items-center gap-2 bg-navy hover:bg-navy-hover text-white font-semibold text-sm px-3.5 py-2 rounded-xl transition-all active:scale-95"
              aria-label="Open cart"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline tabular-nums">
                {cart && cart.item_count > 0 ? `₹${Math.round(cart.total)}` : "Cart"}
              </span>
              {cart && cart.item_count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-coral text-white text-[11px] font-bold flex items-center justify-center shadow-sm animate-pop">
                  {cart.item_count}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleHeaderSearch} className="md:hidden px-4 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search dishes or kitchens in ${selectedCity}...`}
              className="w-full bg-ivory border border-ivory-border rounded-xl pl-10 pr-4 py-2 text-sm text-charcoal placeholder-muted focus:outline-none focus:bg-white focus:border-coral"
            />
          </div>
        </form>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 pt-5 pb-24 lg:pb-14">
        {children}
      </main>

      {/* Editorial Brand Footer (Desktop) */}
      <footer className="hidden lg:block bg-navy text-white/80 mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-4 gap-8 text-sm">
          <div className="col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-coral flex items-center justify-center">
                <UtensilsCrossed className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-extrabold text-xl text-white">
                Twiggy <span className="text-coral">Genie</span>
              </span>
            </div>
            <p className="text-white/65 max-w-sm leading-relaxed">
              Curated Indian food delivery across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune — with dietary and allergen protection built right in.
            </p>
          </div>
          <div className="space-y-2.5">
            <p className="font-bold text-white text-xs uppercase tracking-wider">Explore</p>
            <div className="flex flex-col gap-2 text-white/70">
              <Link to="/dashboard" className="hover:text-coral transition-colors">Home</Link>
              <Link to="/discover" className="hover:text-coral transition-colors">All Restaurants</Link>
              <Link to="/offers" className="hover:text-coral transition-colors">Offers &amp; Coupons</Link>
              <Link to="/genie" className="hover:text-coral transition-colors">Genie AI Assistant</Link>
              <Link to="/orders" className="hover:text-coral transition-colors">My Orders</Link>
            </div>
          </div>
          <div className="space-y-2.5">
            <p className="font-bold text-white text-xs uppercase tracking-wider">Account</p>
            <div className="flex flex-col gap-2 text-white/70">
              <Link to="/profile" className="hover:text-coral transition-colors">Profile &amp; Preferences</Link>
              <Link to="/settings" className="hover:text-coral transition-colors">Account Settings</Link>
              <Link to="/cart" className="hover:text-coral transition-colors">Shopping Cart</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">
          © {new Date().getFullYear()} Twiggy Genie · India AI Open Round 2
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-ivory-border shadow-[0_-4px_16px_rgba(21,43,69,0.06)]">
        <div className="grid grid-cols-5 h-16">
          {[
            { to: "/dashboard", label: "Home", icon: Home },
            { to: "/discover", label: "Explore", icon: Compass },
            { to: "/offers", label: "Offers", icon: Percent },
            { to: "/genie", label: "Genie", icon: Sparkles },
            { to: "/profile", label: "Profile", icon: User },
          ].map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  isActive ? "text-coral" : "text-muted hover:text-navy"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <CartDrawer />

      {/* Clean Toasts */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold shadow-card-hover border animate-fade-up ${
              t.type === "error"
                ? "bg-white border-rose-300 text-rose-700"
                : t.type === "success"
                ? "bg-navy border-navy text-white"
                : "bg-white border-ivory-border text-navy"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
};
