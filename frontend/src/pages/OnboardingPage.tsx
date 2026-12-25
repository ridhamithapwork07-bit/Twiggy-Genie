import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, ShieldCheck, UtensilsCrossed } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { DietType } from "../types";

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const DIETS: { value: DietType; label: string; desc: string }[] = [
  { value: "veg", label: "Vegetarian", desc: "Strictly plant-based & dairy" },
  { value: "jain", label: "Jain", desc: "No meat, egg, or root veggies" },
  { value: "eggetarian", label: "Eggetarian", desc: "Vegetarian plus eggs" },
  { value: "nonveg", label: "Non-Veg", desc: "All dishes allowed" },
];

export const OnboardingPage: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const { notify } = useCart();
  const navigate = useNavigate();

  const [city, setCity] = useState(user?.profile?.city || "Bengaluru");
  const [address, setAddress] = useState(user?.profile?.address || "");
  const [diet, setDiet] = useState<DietType>(user?.profile?.diet || "veg");
  const [allergens, setAllergens] = useState<string[]>(user?.profile?.allergens || []);
  const [budget, setBudget] = useState(String(user?.profile?.default_budget || 500));
  const [saving, setSaving] = useState(false);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        city,
        address: address || `Central ${city}, India`,
        diet,
        allergens,
        default_budget: Number(budget) || 500,
        onboarding_completed: true,
      });
      notify("Preferences saved! Welcome to Twiggy Genie.", "success");
      navigate("/dashboard");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center px-4 py-12">
      <form onSubmit={handleSave} className="w-full max-w-2xl card-surface p-7 sm:p-10 space-y-6 animate-fade-up">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-peach text-coral flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-coral">Personalize Your Kitchen</p>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-navy">
              Set your food preferences
            </h1>
            <p className="text-sm text-muted mt-1">
              We automatically hide or block dishes that conflict with your diet and allergies.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm font-bold text-navy">Dietary preference</label>
          <div className="grid sm:grid-cols-2 gap-3">
            {DIETS.map((d) => (
              <button
                type="button"
                key={d.value}
                onClick={() => setDiet(d.value)}
                className={`text-left p-4 rounded-xl border-2 transition-all ${
                  diet === d.value
                    ? "bg-coral-light border-coral text-navy"
                    : "bg-white border-ivory-border text-charcoal hover:border-coral/40"
                }`}
              >
                <p className="font-bold text-sm text-navy">{d.label}</p>
                <p className="text-xs text-muted mt-0.5">{d.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="block text-sm font-bold text-navy">
            Allergens to block (optional)
          </label>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => {
              const active = allergens.includes(a);
              return (
                <button
                  type="button"
                  key={a}
                  onClick={() => toggleAllergen(a)}
                  className={`px-3.5 py-2 rounded-full text-sm font-semibold border capitalize transition-all ${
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
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy mb-1.5">City</label>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="input-field">
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-navy mb-1.5">Default budget (₹)</label>
            <input
              type="number"
              min={50}
              max={20000}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-navy mb-1.5">Delivery address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={`Indiranagar, ${city}`}
            className="input-field"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="btn-ghost text-sm font-semibold"
          >
            Skip for now
          </button>
          <button type="submit" disabled={saving} className="btn-primary px-7 py-3">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <UtensilsCrossed className="w-4 h-4" />}
            Start Exploring
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
