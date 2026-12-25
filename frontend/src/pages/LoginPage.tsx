import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, UtensilsCrossed } from "lucide-react";
import { extractErrorMessage } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useAuth } from "../context/AuthContext";
import { HERO_BANNER_IMAGE } from "../utils/foodImages";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.profile?.onboarding_completed ? "/dashboard" : "/onboarding");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory grid lg:grid-cols-2">
      {/* Left food visual */}
      <div className="hidden lg:block relative overflow-hidden bg-navy">
        <FoodImage
          src={HERO_BANNER_IMAGE}
          alt="Twiggy Genie Indian feast"
          className="w-full h-full opacity-90"
          eager
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/35 to-transparent flex flex-col justify-end p-12 text-white">
          <p className="pill-badge bg-coral text-white w-fit mb-3">120+ RESTAURANTS</p>
          <h2 className="text-4xl font-display font-extrabold text-white leading-tight max-w-md">
            Hot biryani, crispy dosas &amp; rich curries — right to your door.
          </h2>
          <p className="text-white/75 mt-3 max-w-md text-sm">
            Personalized for your diet and allergens across 6 major Indian cities.
          </p>
        </div>
      </div>

      {/* Right form */}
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
            <h1 className="text-3xl font-display font-extrabold text-navy">Welcome back</h1>
            <p className="text-sm text-muted mt-1">Sign in to order your favourite dishes.</p>
          </div>

          <form onSubmit={handleSubmit} className="card-surface p-7 space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700 font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 text-base mt-2">
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign in
            </button>

            <p className="text-center text-sm text-muted pt-1">
              New to Twiggy Genie?{" "}
              <Link to="/signup" className="text-coral hover:underline font-bold">
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
