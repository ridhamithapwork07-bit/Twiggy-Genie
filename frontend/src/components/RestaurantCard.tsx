import React from "react";
import { Link } from "react-router-dom";
import { Clock, Leaf, Star } from "lucide-react";
import type { Restaurant } from "../types";
import {
  formatPriceForTwo,
  getRestaurantImage,
  getRestaurantOffer,
} from "../utils/foodImages";
import { FoodImage } from "./FoodImage";

interface RestaurantCardProps {
  restaurant: Restaurant;
  compact?: boolean;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({ restaurant, compact }) => {
  const imageSrc = getRestaurantImage(restaurant.cuisine, restaurant.id);
  const offer = getRestaurantOffer(restaurant.id, restaurant.price_band);
  const priceForTwo = formatPriceForTwo(restaurant.price_band, restaurant.avg_price);
  const isPureVeg = restaurant.veg_dish_count >= 18;

  return (
    <Link
      to={`/restaurants/${restaurant.id}`}
      className="group block bg-white rounded-2xl border border-ivory-border overflow-hidden shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-300"
    >
      {/* Food Cover Photo */}
      <div className="relative overflow-hidden aspect-[16/10] bg-ivory-warm">
        <FoodImage
          src={imageSrc}
          alt={restaurant.name}
          className={`w-full h-full group-hover:scale-105 transition-transform duration-500 ${
            !restaurant.is_open ? "grayscale opacity-70" : ""
          }`}
        />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-navy/85 via-navy/35 to-transparent" />

        {/* Offer badge */}
        <span className="absolute bottom-2.5 left-3 font-display font-extrabold text-white text-sm tracking-tight drop-shadow-sm">
          {restaurant.is_open ? offer : "CURRENTLY CLOSED"}
        </span>

        {/* Pure Veg indicator */}
        {isPureVeg && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-white/95 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            <Leaf className="w-3 h-3" />
            PURE VEG
          </span>
        )}

        {/* Closed pill */}
        {!restaurant.is_open && (
          <span className="absolute top-2.5 right-2.5 bg-navy/90 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
            Closed
          </span>
        )}
      </div>

      {/* Details */}
      <div className={compact ? "p-3.5 space-y-1.5" : "p-4 space-y-1.5"}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display font-bold text-[15px] text-navy group-hover:text-coral transition-colors truncate">
            {restaurant.name}
          </h3>
          <span className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-md shrink-0">
            <Star className="w-3 h-3 fill-white" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>

        <p className="text-xs text-muted truncate">
          {restaurant.cuisine} ·{" "}
          {restaurant.nearest_locality
            ? `${restaurant.nearest_locality}, ${restaurant.city}`
            : restaurant.city}
        </p>

        <div className="flex items-center justify-between pt-1.5 text-xs font-medium text-charcoal/80 border-t border-ivory-border/70">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-coral" />
            {restaurant.eta_minutes}–{restaurant.eta_minutes + 5} mins
            {restaurant.distance_km != null && (
              <span className="text-muted">· {restaurant.distance_km} km</span>
            )}
          </span>
          <span className="text-muted tabular-nums">{priceForTwo}</span>
        </div>
      </div>
    </Link>
  );
};
