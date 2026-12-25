import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkles,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { FOOD_CATEGORIES, HERO_BANNER_IMAGE } from "../utils/foodImages";
import { FoodImage } from "../components/FoodImage";

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-ivory text-charcoal flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-ivory-border shadow-nav">
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-coral flex items-center justify-center shadow-soft">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-extrabold text-xl text-navy">
              Twiggy <span className="text-coral">Genie</span>
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link to="/login" className="btn-ghost text-sm font-semibold">
              Log in
            </Link>
            <Link to="/signup" className="btn-primary text-sm">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-5 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <span className="pill-badge bg-peach text-coral-dark px-3.5 py-1.5 text-xs">
              FLAT 40% OFF ON YOUR FIRST ORDER
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-display font-extrabold text-navy leading-[1.08] tracking-tight">
              Craving authentic Indian food?{" "}
              <span className="text-coral">Delivered hot.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted max-w-xl leading-relaxed">
              Discover 120 top-rated kitchens and 3,000 freshly cooked dishes across Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune — tailored to your diet and allergies.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/signup" className="btn-primary px-7 py-3.5 text-base">
                Order Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/login" className="btn-secondary px-6 py-3.5 text-base">
                Explore Restaurants
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-3 text-sm font-medium text-charcoal/80">
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                4.5+ Avg Rating
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-coral" />
                25 min delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Allergen-safe ordering
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="rounded-3xl overflow-hidden shadow-card-hover border-4 border-white aspect-[4/3] bg-ivory-warm">
              <FoodImage
                src={HERO_BANNER_IMAGE}
                alt="Authentic Indian feast with Hyderabadi Biryani and masala dosa"
                className="w-full h-full animate-hero-zoom"
                eager
              />
            </div>
            {/* Floating dish preview card */}
            <div className="hidden sm:flex items-center gap-3 bg-white border border-ivory-border rounded-2xl shadow-card-hover p-3.5 absolute -bottom-5 -left-5 max-w-xs animate-fade-up">
              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                <FoodImage
                  src="/images/biryani-chicken.jpg"
                  alt="Hyderabadi Chicken Biryani"
                  className="w-full h-full"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-coral">POPULAR RIGHT NOW</p>
                <p className="font-display font-bold text-sm text-navy">
                  Hyderabadi Dum Biryani
                </p>
                <p className="text-xs text-muted">Arriving in 24 mins</p>
              </div>
            </div>
          </div>
        </section>

        {/* Category Strip */}
        <section className="max-w-7xl mx-auto px-5 py-12">
          <h2 className="text-2xl font-display font-extrabold text-navy mb-6">
            Explore popular cuisines
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-5 gap-4">
            {FOOD_CATEGORIES.slice(0, 10).map((cat) => (
              <Link
                key={cat.id}
                to="/signup"
                className="group bg-white border border-ivory-border rounded-2xl p-3 flex flex-col items-center gap-2.5 shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all"
              >
                <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-ivory-warm">
                  <FoodImage
                    src={cat.image}
                    alt={cat.label}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="font-display font-bold text-sm text-navy group-hover:text-coral transition-colors">
                  {cat.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Why Twiggy Genie */}
        <section className="max-w-7xl mx-auto px-5 pb-20">
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: ShieldCheck,
                tint: "bg-emerald-50 text-emerald-700",
                title: "Strict Diet & Allergen Guard",
                desc: "Every dish is checked against your vegetarian, Jain, or allergen profile automatically before checkout.",
              },
              {
                icon: Sparkles,
                tint: "bg-peach text-coral",
                title: "Order with Genie AI",
                desc: "Simply say 'spicy veg lunch under ₹300, no peanuts' and review a safe cart in seconds.",
              },
              {
                icon: Clock,
                tint: "bg-skybrand-soft text-navy",
                title: "Real-Time Kitchen Tracking",
                desc: "Follow every stage live from order placement to preparation and doorstep delivery.",
              },
            ].map(({ icon: Icon, tint, title, desc }) => (
              <div key={title} className="card-surface p-6 space-y-3">
                <div className={`w-11 h-11 rounded-xl ${tint} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-lg text-navy">{title}</h3>
                <p className="text-sm text-muted leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-navy text-white/60 py-6 text-center text-xs">
        Twiggy Genie · Fresh Food Delivery · India AI Open Round 2
      </footer>
    </div>
  );
};
