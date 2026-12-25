import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  Percent,
  Star,
  Tag,
  X,
} from "lucide-react";
import { extractErrorMessage, offersApi } from "../api/client";
import { FoodImage } from "../components/FoodImage";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { CouponValidationResult, Offer } from "../types";

export const OffersPage: React.FC = () => {
  const { selectedCity } = useAuth();
  const { cart, notify } = useCart();

  const [offers, setOffers] = useState<Offer[]>([]);
  const [dataNote, setDataNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [testCode, setTestCode] = useState("");
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<CouponValidationResult | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    offersApi
      .list(selectedCity)
      .then((res) => {
        setOffers(res.offers);
        setDataNote(res.data_note);
      })
      .finally(() => setLoading(false));
  }, [selectedCity]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    notify(`Coupon code ${code} copied!`, "success");
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleValidate = async (codeToCheck?: string) => {
    const code = (codeToCheck ?? testCode).trim().toUpperCase();
    if (!code) return;
    setTestCode(code);
    setValidating(true);
    setValidationResult(null);
    setValidationError(null);
    try {
      const subtotal = cart?.subtotal && cart.subtotal > 0 ? cart.subtotal : 0;
      const res = await offersApi.validate({
        code,
        subtotal,
        restaurant_id: cart?.restaurant_id || undefined,
        city: selectedCity,
      });
      setValidationResult(res);
    } catch (err) {
      setValidationError(extractErrorMessage(err));
    } finally {
      setValidating(false);
    }
  };

  const activeOffers = offers.filter((o) => o.status === "active");
  const inactiveOffers = offers.filter((o) => o.status !== "active");

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-navy text-white p-7 sm:p-10 shadow-card-hover">
        <FoodImage
          src="/images/hero-feast.jpg"
          alt="Twiggy Genie Offers"
          className="absolute inset-0 w-full h-full opacity-25"
          eager
        />
        <div className="relative z-10 max-w-2xl space-y-3">
          <span className="pill-badge bg-coral text-white px-3 py-1 text-xs">
            <Percent className="w-3.5 h-3.5" />
            OFFERS IN {selectedCity.toUpperCase()}
          </span>
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white">
            Available Coupons &amp; Deals
          </h1>
          <p className="text-white/80 text-sm sm:text-base">
            Tap any offer to inspect full eligibility conditions and real participating restaurants in {selectedCity}.
          </p>
        </div>
      </section>

      {/* Transparent Data Note */}
      {dataNote && (
        <div className="flex items-start gap-2.5 bg-skybrand-soft border border-skybrand/40 rounded-2xl p-4 text-xs text-navy">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-navy" />
          <span>{dataNote}</span>
        </div>
      )}

      {/* Coupon Validator */}
      <section className="card-surface p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-navy">Check a coupon code</h2>
            <p className="text-xs text-muted">
              Checked against your current cart subtotal (₹{(cart?.subtotal || 0).toFixed(0)}) and selected city ({selectedCity}).
            </p>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleValidate();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            value={testCode}
            onChange={(e) => setTestCode(e.target.value.toUpperCase())}
            placeholder="Enter coupon code (e.g. GENIE40, BIRYANI100, FESTIVE2025)"
            className="input-field font-mono uppercase"
          />
          <button type="submit" disabled={validating || !testCode.trim()} className="btn-primary px-6 shrink-0">
            {validating && <Loader2 className="w-4 h-4 animate-spin" />}
            Verify Coupon
          </button>
        </form>

        {validationResult && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {validationResult.message}
          </div>
        )}
        {validationError && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            {validationError}
          </div>
        )}
      </section>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-coral" />
          Loading offers...
        </div>
      ) : (
        <>
          {/* Active Offers */}
          <section className="space-y-4">
            <h2 className="text-2xl font-display font-extrabold text-navy">
              Active offers ({activeOffers.length})
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeOffers.map((offer) => (
                <div
                  key={offer.id}
                  className="card-surface overflow-hidden flex flex-col hover:shadow-card-hover transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedOffer(offer)}
                    className="relative aspect-[16/9] overflow-hidden bg-ivory-warm text-left group"
                  >
                    <FoodImage
                      src={offer.image}
                      alt={offer.title}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/25 to-transparent" />
                    <span className="absolute top-3 left-3 pill-badge bg-emerald-600 text-white text-[10px]">
                      ACTIVE
                    </span>
                    {!offer.eligible_for_city && (
                      <span className="absolute top-3 right-3 pill-badge bg-amber-500 text-white text-[10px]">
                        Other cities
                      </span>
                    )}
                    <p className="absolute bottom-3 left-3 right-3 font-display font-extrabold text-white text-lg leading-tight">
                      {offer.title}
                    </p>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-xs text-muted leading-relaxed">{offer.description}</p>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        <span className="bg-ivory border border-ivory-border px-2 py-0.5 rounded-full text-navy">
                          Min order ₹{offer.min_order}
                        </span>
                        <span className="bg-ivory border border-ivory-border px-2 py-0.5 rounded-full text-navy">
                          Max off ₹{offer.max_discount}
                        </span>
                        <span className="bg-ivory border border-ivory-border px-2 py-0.5 rounded-full text-muted">
                          {offer.eligible_restaurant_count} outlets in {selectedCity}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-ivory-border">
                      <div className="flex items-center justify-between bg-coral-light border border-dashed border-coral/50 rounded-xl px-3 py-2">
                        <span className="font-mono font-extrabold text-sm text-coral-dark">
                          {offer.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyCode(offer.code)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-navy hover:text-coral"
                        >
                          {copiedCode === offer.code ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOffer(offer)}
                          className="btn-secondary flex-1 text-xs py-2"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleValidate(offer.code)}
                          className="btn-primary flex-1 text-xs py-2"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Expired & Unavailable Offers */}
          {inactiveOffers.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-display font-extrabold text-navy">
                Expired &amp; unavailable offers
              </h2>
              <div className="grid md:grid-cols-2 gap-4">
                {inactiveOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="card-surface p-4 flex gap-4 opacity-75 grayscale-[0.4]"
                  >
                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-ivory-warm shrink-0">
                      <FoodImage src={offer.image} alt={offer.title} className="w-full h-full" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`pill-badge text-[10px] uppercase ${
                            offer.status === "expired"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {offer.status}
                        </span>
                        <span className="font-mono text-xs font-bold text-muted">{offer.code}</span>
                      </div>
                      <h3 className="font-display font-bold text-navy text-sm">{offer.title}</h3>
                      <p className="text-xs text-muted">{offer.description}</p>
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[11px] text-muted inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Ended {offer.valid_until}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleValidate(offer.code)}
                          className="text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Test code
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Offer Details Modal */}
      {selectedOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy/55 backdrop-blur-[2px]"
            onClick={() => setSelectedOffer(null)}
          />
          <div className="relative bg-white border border-ivory-border rounded-3xl shadow-card-hover max-w-xl w-full max-h-[85vh] overflow-y-auto animate-fade-up">
            <div className="relative h-44 bg-navy">
              <FoodImage
                src={selectedOffer.image}
                alt={selectedOffer.title}
                className="w-full h-full opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/85 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-navy flex items-center justify-center hover:bg-white"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <span className="pill-badge bg-coral text-white text-[10px] mb-1">
                  <Tag className="w-3 h-3" />
                  {selectedOffer.code}
                </span>
                <h3 className="font-display font-extrabold text-2xl text-white">
                  {selectedOffer.title}
                </h3>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm text-charcoal">{selectedOffer.description}</p>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-ivory border border-ivory-border rounded-xl p-3">
                  <p className="text-[10px] font-bold uppercase text-muted">Min Order</p>
                  <p className="font-display font-extrabold text-navy mt-0.5">₹{selectedOffer.min_order}</p>
                </div>
                <div className="bg-ivory border border-ivory-border rounded-xl p-3">
                  <p className="text-[10px] font-bold uppercase text-muted">Max Savings</p>
                  <p className="font-display font-extrabold text-navy mt-0.5">₹{selectedOffer.max_discount}</p>
                </div>
                <div className="bg-ivory border border-ivory-border rounded-xl p-3">
                  <p className="text-[10px] font-bold uppercase text-muted">Valid Until</p>
                  <p className="font-display font-bold text-navy text-xs mt-1">{selectedOffer.valid_until}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Conditions</p>
                <ul className="space-y-1.5 text-sm text-charcoal">
                  {selectedOffer.conditions.map((c, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Eligible Restaurants in {selectedCity} ({selectedOffer.eligible_restaurants.length})
                </p>
                {selectedOffer.eligible_restaurants.length === 0 ? (
                  <p className="text-xs text-muted bg-ivory border border-ivory-border rounded-xl p-3">
                    No open restaurants in {selectedCity} are eligible for this offer.
                    {selectedOffer.eligible_cities.length > 0 &&
                      ` Available in: ${selectedOffer.eligible_cities.join(", ")}.`}
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {selectedOffer.eligible_restaurants.slice(0, 8).map((r) => (
                      <Link
                        key={r.id}
                        to={`/restaurants/${r.id}`}
                        onClick={() => setSelectedOffer(null)}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-ivory border border-ivory-border hover:border-coral/50 transition-colors"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-navy truncate">{r.name}</p>
                          <p className="text-[11px] text-muted truncate">{r.cuisine}</p>
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 shrink-0">
                          <Star className="w-3 h-3 fill-emerald-600" />
                          {r.rating.toFixed(1)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => copyCode(selectedOffer.code)}
                  className="btn-secondary flex-1"
                >
                  <Copy className="w-4 h-4" />
                  Copy {selectedOffer.code}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = selectedOffer.code;
                    setSelectedOffer(null);
                    handleValidate(code);
                  }}
                  className="btn-primary flex-1"
                >
                  Apply Offer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
