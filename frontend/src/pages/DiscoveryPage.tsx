import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, Info, Leaf, MapPin, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { metaApi, restaurantApi } from "../api/client";
import { RestaurantCard } from "../components/RestaurantCard";
import { useAuth } from "../context/AuthContext";
import type { LocalityOption, Restaurant } from "../types";

export const DiscoveryPage: React.FC = () => {
  const { selectedCity, selectedLocality, setLocation } = useAuth();
  const [params] = useSearchParams();

  const [query, setQuery] = useState(params.get("q") || "");
  const [city, setCity] = useState(selectedCity);
  const [locality, setLocality] = useState(selectedLocality);
  const [cuisine, setCuisine] = useState(params.get("cuisine") || "");
  const [minRating, setMinRating] = useState(params.get("rating") || "");
  const [maxEta, setMaxEta] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);

  const [cities, setCities] = useState<string[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [localitiesMap, setLocalitiesMap] = useState<Record<string, LocalityOption[]>>({});
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [total, setTotal] = useState(0);
  const [coverageMode, setCoverageMode] = useState("city_only");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    metaApi.filters().then((f) => {
      setCities(f.cities);
      setCuisines(f.cuisines);
    });
    metaApi.locations().then((loc) => {
      setLocalitiesMap(loc.localities || {});
    });
  }, []);

  // Keep Discovery in sync when user changes location in the top header
  useEffect(() => {
    setCity(selectedCity);
    setLocality(selectedLocality);
  }, [selectedCity, selectedLocality]);

  useEffect(() => {
    const q = params.get("q");
    const c = params.get("cuisine");
    const r = params.get("rating");
    if (q !== null) setQuery(q);
    if (c !== null) setCuisine(c);
    if (r !== null) setMinRating(r);
  }, [params]);

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await restaurantApi.search({
        query: query || undefined,
        city: city || undefined,
        locality: city && locality ? locality : undefined,
        max_distance_km: city && locality ? 15 : undefined,
        cuisine: cuisine || undefined,
        min_rating: minRating ? Number(minRating) : undefined,
        max_eta_minutes: maxEta ? Number(maxEta) : undefined,
        veg_only: vegOnly || undefined,
        open_only: openOnly || undefined,
        limit: 120,
      });
      setRestaurants(res.restaurants);
      setTotal(res.total_matching);
      setCoverageMode(res.coverage_mode || "city_only");
    } finally {
      setLoading(false);
    }
  }, [query, city, locality, cuisine, minRating, maxEta, vegOnly, openOnly]);

  useEffect(() => {
    const t = setTimeout(fetchRestaurants, 120);
    return () => clearTimeout(t);
  }, [fetchRestaurants]);

  const activeLocalities = localitiesMap[city] || [];

  const handleCityChange = async (nextCity: string) => {
    setCity(nextCity);
    setLocality("");
    if (nextCity) {
      await setLocation(nextCity, "");
    }
  };

  const handleLocalityChange = async (nextLocality: string) => {
    setLocality(nextLocality);
    if (!city) return;
    const match = activeLocalities.find((l) => l.name === nextLocality);
    await setLocation(
      city,
      nextLocality,
      match ? { lat: match.lat, lng: match.lng } : undefined
    );
  };

  const clearFilters = () => {
    setQuery("");
    setCuisine("");
    setMinRating("");
    setMaxEta("");
    setVegOnly(false);
    setOpenOnly(false);
  };

  const locationSummary =
    city && locality ? `${locality}, ${city}` : city || "all cities";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-navy">
            {cuisine ? `${cuisine} Restaurants` : "Explore Restaurants"}
          </h1>
          <p className="text-sm text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
            <MapPin className="w-3.5 h-3.5 text-coral" />
            <span>
              {total} outlet{total === 1 ? "" : "s"} serving{" "}
              <strong className="text-navy">{locationSummary}</strong>
              {coverageMode === "distance_radius" ? " (within 15 km delivery radius)" : ""}
            </span>
          </p>
        </div>
        {(query || cuisine || minRating || maxEta || vegOnly || openOnly) && (
          <button
            onClick={clearFilters}
            className="btn-ghost text-sm text-coral font-bold self-start"
          >
            <X className="w-4 h-4" />
            Clear filters
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="card-surface p-4 space-y-3.5">
        <div className="grid md:grid-cols-12 gap-3">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search in ${locationSummary}...`}
              className="input-field pl-10"
            />
          </div>
          <select
            value={city}
            onChange={(e) => handleCityChange(e.target.value)}
            className="input-field md:col-span-3"
            aria-label="Filter by city"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={locality}
            onChange={(e) => handleLocalityChange(e.target.value)}
            disabled={!city || activeLocalities.length === 0}
            className="input-field md:col-span-3 disabled:opacity-60"
            aria-label="Filter by locality"
          >
            <option value="">All localities in {city || "city"}</option>
            {activeLocalities.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="input-field md:col-span-2"
            aria-label="Filter by cuisine"
          >
            <option value="">All cuisines</option>
            {cuisines.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Quick Filters
          </span>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`pill-badge px-3 py-1.5 text-xs border transition-colors ${
              vegOnly
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-charcoal border-ivory-border hover:border-emerald-400"
            }`}
          >
            <Leaf className="w-3.5 h-3.5" />
            Veg Available
          </button>
          <button
            type="button"
            onClick={() => setOpenOnly((v) => !v)}
            className={`pill-badge px-3 py-1.5 text-xs border transition-colors ${
              openOnly
                ? "bg-navy text-white border-navy"
                : "bg-white text-charcoal border-ivory-border hover:border-navy/40"
            }`}
          >
            Open Now
          </button>
          <button
            type="button"
            onClick={() => setMinRating((r) => (r === "4.3" ? "" : "4.3"))}
            className={`pill-badge px-3 py-1.5 text-xs border transition-colors ${
              minRating === "4.3"
                ? "bg-coral text-white border-coral"
                : "bg-white text-charcoal border-ivory-border hover:border-coral/40"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Rating 4.3+
          </button>
          <button
            type="button"
            onClick={() => setMaxEta((e) => (e === "30" ? "" : "30"))}
            className={`pill-badge px-3 py-1.5 text-xs border transition-colors ${
              maxEta === "30"
                ? "bg-coral text-white border-coral"
                : "bg-white text-charcoal border-ivory-border hover:border-coral/40"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Under 30 mins
          </button>
        </div>

        {city && locality && (
          <div className="flex items-start gap-2 rounded-xl bg-skybrand-soft border border-skybrand/40 px-3 py-2 text-[11px] text-navy">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              The competition dataset contains city and GPS coordinates (`lat`/`lng`) without street locality labels. Showing outlets in <strong>{city}</strong> within <strong>15 km</strong> of <strong>{locality}</strong>, sorted by distance.
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card-surface h-64 animate-pulse bg-white" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="card-surface p-14 text-center space-y-3">
          <MapPin className="w-8 h-8 text-coral mx-auto opacity-80" />
          <p className="font-display font-bold text-lg text-navy">
            No restaurants available in {locationSummary}
          </p>
          <p className="text-sm text-muted max-w-md mx-auto">
            {locality
              ? `No outlets from our dataset are within 15 km of ${locality}. Try viewing all outlets in ${city} or clearing your filters.`
              : "Try adjusting your city, cuisine or rating filters."}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            {locality && (
              <button
                type="button"
                onClick={() => handleLocalityChange("")}
                className="btn-primary text-sm"
              >
                Show all of {city}
              </button>
            )}
            <button type="button" onClick={clearFilters} className="btn-secondary text-sm">
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} />
          ))}
        </div>
      )}
    </div>
  );
};
