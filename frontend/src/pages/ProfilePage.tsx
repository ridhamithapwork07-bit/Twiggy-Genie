import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bookmark,
  Edit3,
  Heart,
  Loader2,
  LogOut,
  MapPin,
  ReceiptText,
  Save,
  Settings,
  ShieldAlert,
  User,
  Utensils,
} from "lucide-react";
import { orderApi, restaurantApi } from "../api/client";
import { RestaurantCard } from "../components/RestaurantCard";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { DietType, Order, Restaurant } from "../types";

type TabKey =
  | "overview"
  | "personal"
  | "addresses"
  | "food"
  | "diet"
  | "allergens"
  | "orders"
  | "saved";

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, logout } = useAuth();
  const { notify } = useCart();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>("overview");
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState(user?.name || "");
  const [city, setCity] = useState(user?.profile?.city || "Bengaluru");
  const [address, setAddress] = useState(user?.profile?.address || "");
  const [diet, setDiet] = useState<DietType>(user?.profile?.diet || "veg");
  const [allergens, setAllergens] = useState<string[]>(user?.profile?.allergens || []);
  const [budget, setBudget] = useState(String(user?.profile?.default_budget || 500));
  const [saving, setSaving] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [savedRests, setSavedRests] = useState<Restaurant[]>([]);

  useEffect(() => {
    orderApi.list().then(setOrders).catch(() => {});
    restaurantApi
      .search({ city: user?.profile?.city, open_only: true, limit: 4 })
      .then((r) => setSavedRests(r.restaurants))
      .catch(() => {});
  }, [user?.profile?.city]);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name,
        city,
        address,
        diet,
        allergens,
        default_budget: Number(budget) || 500,
        onboarding_completed: true,
      });
      setEditing(false);
      notify("Profile updated successfully!", "success");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const initials = (user?.name || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarItems: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: "overview", label: "Profile overview", icon: User },
    { key: "personal", label: "Personal information", icon: Edit3 },
    { key: "addresses", label: "Saved addresses", icon: MapPin },
    { key: "food", label: "Food preferences", icon: Utensils },
    { key: "diet", label: "Dietary preferences", icon: Heart },
    { key: "allergens", label: "Allergens", icon: ShieldAlert },
    { key: "orders", label: "Order history", icon: ReceiptText },
    { key: "saved", label: "Saved restaurants", icon: Bookmark },
  ];

  return (
    <div className="space-y-6">
      {/* Large Profile Header */}
      <div className="card-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 bg-gradient-to-r from-navy to-navy-800 text-white">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-coral text-white font-display font-extrabold text-2xl flex items-center justify-center border-4 border-white/25 shrink-0 shadow-soft">
            {initials}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-white">
              {user?.name}
            </h1>
            <p className="text-white/75 text-sm mt-0.5">{user?.email}</p>
            <div className="flex flex-wrap gap-2 mt-2.5">
              <span className="pill-badge bg-white/15 text-white border border-white/20 uppercase text-[11px]">
                {user?.profile?.diet}
              </span>
              <span className="pill-badge bg-coral text-white text-[11px]">
                {user?.profile?.city}
              </span>
              <span className="pill-badge bg-white/15 text-white text-[11px]">
                {orders.length} Orders
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab("personal");
            setEditing(true);
          }}
          className="inline-flex items-center gap-2 bg-white text-navy hover:bg-peach font-bold rounded-xl px-5 py-2.5 text-sm self-start sm:self-center transition-colors"
        >
          <Edit3 className="w-4 h-4 text-coral" />
          Edit Profile
        </button>
      </div>

      {/* Full-Page Sidebar + Content */}
      <div className="grid lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 card-surface p-3 h-fit space-y-1">
          {sidebarItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors text-left ${
                tab === key
                  ? "bg-coral-light text-coral"
                  : "text-charcoal hover:bg-ivory-warm hover:text-navy"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
          <div className="pt-2 mt-2 border-t border-ivory-border space-y-1">
            <Link
              to="/settings"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-charcoal hover:bg-ivory-warm hover:text-navy transition-colors"
            >
              <Settings className="w-4 h-4 shrink-0" />
              Account settings
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              Logout
            </button>
          </div>
        </aside>

        <section className="lg:col-span-9 card-surface p-6 sm:p-8 space-y-6">
          {tab === "overview" && (
            <div className="space-y-6">
              <h2 className="text-xl font-display font-extrabold text-navy">Profile Overview</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-ivory border border-ivory-border rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Full Name</p>
                  <p className="font-display font-bold text-navy mt-1">{user?.name}</p>
                </div>
                <div className="bg-ivory border border-ivory-border rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Email</p>
                  <p className="font-display font-bold text-navy mt-1">{user?.email}</p>
                </div>
                <div className="bg-ivory border border-ivory-border rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Primary Delivery Address
                  </p>
                  <p className="font-semibold text-charcoal mt-1">
                    {user?.profile?.address || `Central ${user?.profile?.city}`}
                  </p>
                </div>
                <div className="bg-ivory border border-ivory-border rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Default Meal Budget
                  </p>
                  <p className="font-display font-bold text-navy mt-1 tabular-nums">
                    ₹{Math.round(user?.profile?.default_budget || 500)}
                  </p>
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1.5">
                <p className="font-bold text-sm text-emerald-800">Active Food Safety Guardrails</p>
                <p className="text-xs text-emerald-700">
                  Diet: <strong className="uppercase">{user?.profile?.diet}</strong> · Blocked allergens:{" "}
                  <strong>
                    {user?.profile?.allergens?.length
                      ? user.profile.allergens.join(", ")
                      : "None configured"}
                  </strong>
                </p>
              </div>
            </div>
          )}

          {tab === "personal" && (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-extrabold text-navy">
                  Personal Information
                </h2>
                {!editing && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="btn-secondary text-sm py-2"
                  >
                    Edit
                  </button>
                )}
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">Full Name</label>
                  <input
                    value={name}
                    disabled={!editing}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field disabled:bg-ivory disabled:text-muted"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">Email Address</label>
                  <input
                    value={user?.email || ""}
                    disabled
                    className="input-field disabled:bg-ivory disabled:text-muted"
                  />
                </div>
              </div>
              {editing && (
                <div className="flex gap-3">
                  <button type="submit" disabled={saving} className="btn-primary px-6">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </form>
          )}

          {tab === "addresses" && (
            <form onSubmit={handleSave} className="space-y-5">
              <h2 className="text-xl font-display font-extrabold text-navy">Saved Addresses</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="input-field"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-navy mb-1.5">
                    Street / Area
                  </label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={`Indiranagar, ${city}`}
                    className="input-field"
                  />
                </div>
              </div>
              <button type="submit" disabled={saving} className="btn-primary px-6">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Address
              </button>
            </form>
          )}

          {tab === "food" && (
            <form onSubmit={handleSave} className="space-y-5">
              <h2 className="text-xl font-display font-extrabold text-navy">Food Preferences</h2>
              <p className="text-sm text-muted">
                Used by Genie AI and homepage recommendations to tailor meals to your budget.
              </p>
              <div className="max-w-xs">
                <label className="block text-sm font-semibold text-navy mb-1.5">
                  Default Meal Budget (₹)
                </label>
                <input
                  type="number"
                  min={50}
                  max={20000}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={saving} className="btn-primary px-6">
                <Save className="w-4 h-4" />
                Save Preference
              </button>
            </form>
          )}

          {tab === "diet" && (
            <form onSubmit={handleSave} className="space-y-5">
              <h2 className="text-xl font-display font-extrabold text-navy">Dietary Preferences</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {(["veg", "jain", "eggetarian", "nonveg"] as DietType[]).map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => setDiet(d)}
                    className={`p-4 rounded-xl border-2 text-left capitalize font-bold transition-all ${
                      diet === d
                        ? "border-coral bg-coral-light text-navy"
                        : "border-ivory-border bg-white text-charcoal hover:border-coral/40"
                    }`}
                  >
                    {d === "veg" ? "Vegetarian" : d}
                  </button>
                ))}
              </div>
              <button type="submit" disabled={saving} className="btn-primary px-6">
                <Save className="w-4 h-4" />
                Save Diet
              </button>
            </form>
          )}

          {tab === "allergens" && (
            <form onSubmit={handleSave} className="space-y-5">
              <h2 className="text-xl font-display font-extrabold text-navy">Blocked Allergens</h2>
              <p className="text-sm text-muted">
                Any dish containing a selected allergen is automatically blocked from your cart.
              </p>
              <div className="flex flex-wrap gap-2.5">
                {ALLERGENS.map((a) => {
                  const active = allergens.includes(a);
                  return (
                    <button
                      type="button"
                      key={a}
                      onClick={() => toggleAllergen(a)}
                      className={`px-4 py-2 rounded-full text-sm font-semibold border capitalize transition-all ${
                        active
                          ? "bg-rose-50 border-rose-400 text-rose-700"
                          : "bg-white border-ivory-border text-charcoal hover:border-navy/40"
                      }`}
                    >
                      {a.replace("_", " ")}
                    </button>
                  );
                })}
              </div>
              <button type="submit" disabled={saving} className="btn-primary px-6">
                <Save className="w-4 h-4" />
                Save Allergens
              </button>
            </form>
          )}

          {tab === "orders" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-extrabold text-navy">Order History</h2>
                <Link to="/orders" className="text-sm font-bold text-coral hover:underline">
                  View full page
                </Link>
              </div>
              {orders.length === 0 ? (
                <p className="text-sm text-muted py-6">No orders placed yet.</p>
              ) : (
                <div className="space-y-3">
                  {orders.slice(0, 5).map((o) => (
                    <Link
                      key={o.order_id}
                      to={`/orders/${o.order_id}`}
                      className="flex items-center justify-between p-4 rounded-xl bg-ivory border border-ivory-border hover:border-coral/40 transition-colors"
                    >
                      <div>
                        <p className="font-bold text-sm text-navy">{o.restaurant_name}</p>
                        <p className="text-xs text-muted">{o.order_id}</p>
                      </div>
                      <span className="font-bold text-sm text-navy tabular-nums">
                        ₹{o.total.toFixed(0)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "saved" && (
            <div className="space-y-4">
              <h2 className="text-xl font-display font-extrabold text-navy">
                Recommended Kitchens in {user?.profile?.city}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {savedRests.map((r) => (
                  <RestaurantCard key={r.id} restaurant={r} compact />
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
