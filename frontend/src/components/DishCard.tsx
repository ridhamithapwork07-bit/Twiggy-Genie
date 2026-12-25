import React, { useState } from "react";
import { Check, Clock, Flame, Plus, ShieldAlert, Star } from "lucide-react";
import type { Dish } from "../types";
import { getDishDescription, getDishImage } from "../utils/foodImages";
import { FoodImage } from "./FoodImage";

interface DishCardProps {
  dish: Dish;
  cuisineFallback?: string;
  onAdd: (dishId: string) => void;
  disabled?: boolean;
  variant?: "horizontal" | "card";
}

export const DishCard: React.FC<DishCardProps> = ({
  dish,
  cuisineFallback,
  onAdd,
  disabled,
  variant = "card",
}) => {
  const [justAdded, setJustAdded] = useState(false);
  const imageSrc = getDishImage(dish.name, cuisineFallback);
  const desc = getDishDescription(dish);

  const vegBorder =
    dish.veg_type === "veg"
      ? "border-emerald-600"
      : dish.veg_type === "egg"
      ? "border-amber-500"
      : "border-rose-600";
  const vegDot =
    dish.veg_type === "veg"
      ? "bg-emerald-600"
      : dish.veg_type === "egg"
      ? "bg-amber-500"
      : "bg-rose-600";

  const handleAdd = () => {
    onAdd(dish.id);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };

  if (variant === "horizontal") {
    return (
      <div
        className={`flex items-start justify-between gap-4 bg-white border border-ivory-border rounded-2xl p-4 hover:shadow-card transition-all duration-200 ${
          !dish.compatible_with_profile ? "opacity-80" : ""
        }`}
      >
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <span
              className={`w-4 h-4 rounded-[3px] border-[1.5px] ${vegBorder} flex items-center justify-center shrink-0`}
              title={dish.veg_type}
            >
              <span className={`w-2 h-2 rounded-full ${vegDot}`} />
            </span>
            {dish.jain_friendly && (
              <span className="pill-badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] py-0">
                Jain
              </span>
            )}
            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700">
              <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
              {dish.rating.toFixed(1)}
            </span>
          </div>

          <h4 className="font-display font-bold text-[15px] text-navy leading-snug">
            {dish.name}
          </h4>

          <p className="font-bold text-sm text-charcoal tabular-nums">
            ₹{Math.round(dish.price)}
          </p>

          <p className="text-xs text-muted leading-relaxed line-clamp-2">{desc}</p>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <Flame
                className={`w-3 h-3 ${
                  dish.spice_level >= 4
                    ? "text-rose-500"
                    : dish.spice_level >= 2
                    ? "text-coral"
                    : "text-slate-400"
                }`}
              />
              Spice {dish.spice_level}/5
            </span>
            {dish.allergens.length > 0 && (
              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                Contains: {dish.allergens.join(", ")}
              </span>
            )}
          </div>

          {!dish.compatible_with_profile && dish.restriction_reason && (
            <div className="inline-flex items-start gap-1.5 mt-1 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{dish.restriction_reason}</span>
            </div>
          )}
        </div>

        {/* Dish Photo + Floating ADD button */}
        <div className="relative w-28 sm:w-32 shrink-0 pb-3">
          <div className="w-28 h-24 sm:w-32 sm:h-28 rounded-xl overflow-hidden bg-ivory-warm border border-ivory-border">
            <FoodImage
              src={imageSrc}
              alt={dish.name}
              className="w-full h-full hover:scale-105 transition-transform duration-300"
            />
          </div>
          {dish.compatible_with_profile ? (
            <button
              type="button"
              onClick={handleAdd}
              disabled={disabled}
              className={`absolute bottom-0 left-1/2 -translate-x-1/2 inline-flex items-center justify-center gap-1 font-extrabold text-xs px-5 py-1.5 rounded-lg border shadow-sm transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                justAdded
                  ? "bg-emerald-600 border-emerald-600 text-white animate-pop"
                  : "bg-white border-coral/40 text-coral hover:bg-coral hover:text-white"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  ADDED
                </>
              ) : (
                <>
                  ADD
                  <Plus className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          ) : (
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-bold px-3 py-1 rounded-lg whitespace-nowrap">
              Blocked
            </span>
          )}
        </div>
      </div>
    );
  }

  // Vertical card variant (Dashboard / Discovery / Genie recommendations)
  return (
    <div
      className={`group bg-white border border-ivory-border rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 flex flex-col ${
        !dish.compatible_with_profile ? "opacity-80" : ""
      }`}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-ivory-warm">
        <FoodImage
          src={imageSrc}
          alt={dish.name}
          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
        />
        <span
          className={`absolute top-2.5 left-2.5 w-5 h-5 rounded bg-white/95 border-[1.5px] ${vegBorder} flex items-center justify-center shadow-sm`}
          title={dish.veg_type}
        >
          <span className={`w-2.5 h-2.5 rounded-full ${vegDot}`} />
        </span>
        {dish.jain_friendly && (
          <span className="absolute top-2.5 right-2.5 bg-white/95 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            Jain
          </span>
        )}
      </div>

      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-display font-bold text-sm text-navy leading-snug line-clamp-1">
              {dish.name}
            </h4>
            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700 shrink-0">
              <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
              {dish.rating.toFixed(1)}
            </span>
          </div>
          {dish.restaurant_name && (
            <p className="text-xs text-muted truncate">{dish.restaurant_name}</p>
          )}
          <div className="flex items-center gap-2 text-[11px] text-muted pt-0.5">
            {dish.eta_minutes ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-coral" />
                {dish.eta_minutes}m
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-coral" />
                {dish.prep_minutes}m prep
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3 h-3 text-coral" />
              {dish.spice_level}/5
            </span>
          </div>
          {!dish.compatible_with_profile && dish.restriction_reason && (
            <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 mt-1 line-clamp-2">
              {dish.restriction_reason}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-ivory-border/70">
          <span className="font-display font-extrabold text-base text-navy tabular-nums">
            ₹{Math.round(dish.price)}
          </span>
          {dish.compatible_with_profile ? (
            <button
              type="button"
              onClick={handleAdd}
              disabled={disabled}
              className={`inline-flex items-center gap-1 font-bold text-xs px-3.5 py-1.5 rounded-lg border transition-all active:scale-95 disabled:opacity-40 ${
                justAdded
                  ? "bg-emerald-600 border-emerald-600 text-white animate-pop"
                  : "bg-coral-light border-coral/30 text-coral hover:bg-coral hover:text-white"
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Added
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </>
              )}
            </button>
          ) : (
            <span className="text-[11px] font-bold text-rose-600">Blocked</span>
          )}
        </div>
      </div>
    </div>
  );
};
