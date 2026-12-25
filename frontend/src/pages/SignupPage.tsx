import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, UtensilsCrossed } from "lucide-react";
import { extractErrorMessage } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useAuth } from "../context/AuthContext";
import type { DietType } from "../types";

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

export const SignupPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState<DietType>("veg");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        city,
        diet,
        allergens: [],
        default_budget: 500,
      });
      navigate("/onboarding");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory grid lg:grid-cols-2">
      <div className="hidden lg:block relative overflow-hidden bg-navy">
        <FoodImage
          src="/images/chole-bhature.jpg"
          alt="Fresh North Indian Chole Bhature"
          className="w-full h-full opacity-90"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/35 to-transparent flex flex-col justify-end p-12 text-white">
          <p className="pill-badge bg-coral text-white w-fit mb-3">FREE DELIVERY OFFER</p>
          <h2 className="text-4xl font-display font-extrabold text-white leading-tight max-w-md">
            Join thousands ordering safer, tastier Indian food.
          </h2>
          <p className="text-white/75 mt-3 max-w-md text-sm">
            Save your dietary preference and allergen guardrails once — we handle the rest on every menu.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6 animate-fade-up">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-coral flex items-center justify-center shadow-soft">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-extrabold text-xl text-navy">
              Twiggy <span className="text-coral">Genie</span>
            </span>
          </Link>

          <div>
            <h1 className="text-3xl font-display font-extrabold text-navy">Create your account</h1>
            <p className="text-sm text-muted mt-1">Start ordering in less than a minute.</p>
          </div>

          <form onSubmit={handleSubmit} className="card-surface p-7 space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700 font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">City</label>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="input-field">
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-navy mb-1.5">Diet</label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietType)}
                  className="input-field"
                >
                  <option value="veg">Vegetarian</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-Veg</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 text-base mt-2">
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Create account
            </button>

            <p className="text-center text-sm text-muted pt-1">
              Already have an account?{" "}
              <Link to="/login" className="text-coral hover:underline font-bold">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
