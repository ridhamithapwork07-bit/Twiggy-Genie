/**
 * Centralized food photography mapping for Twiggy Genie.
 * Every dish name, restaurant cuisine, and homepage category resolves
 * deterministically to a relevant local high-resolution food photograph
 * stored in /images/*.jpg — zero broken links, zero mismatched dishes.
 */

export interface FoodCategory {
  id: string;
  label: string;
  cuisineFilter?: string;
  queryFilter?: string;
  image: string;
}

export const HERO_BANNER_IMAGE = "/images/hero-feast.jpg";

export const FOOD_CATEGORIES: FoodCategory[] = [
  { id: "biryani", label: "Biryani", cuisineFilter: "Biryani", image: "/images/biryani-chicken.jpg" },
  { id: "south-indian", label: "South Indian", cuisineFilter: "South Indian", image: "/images/masala-dosa.jpg" },
  { id: "north-indian", label: "North Indian", cuisineFilter: "North Indian", image: "/images/butter-chicken.jpg" },
  { id: "chinese", label: "Chinese", cuisineFilter: "Chinese", image: "/images/chinese-noodles.jpg" },
  { id: "pizza", label: "Pizza", queryFilter: "paneer", image: "/images/pizza-tile.jpg" },
  { id: "burgers", label: "Burgers", queryFilter: "roll", image: "/images/burger-tile.jpg" },
  { id: "desserts", label: "Desserts", cuisineFilter: "Desserts", image: "/images/gulab-jamun.jpg" },
  { id: "beverages", label: "Beverages", queryFilter: "mango", image: "/images/beverage-tile.jpg" },
  { id: "healthy", label: "Healthy Food", cuisineFilter: "Healthy", image: "/images/healthy-bowl.jpg" },
  { id: "snacks", label: "Snacks", cuisineFilter: "Street Food", image: "/images/pani-puri.jpg" },
];

export const CUISINE_IMAGES: Record<string, string[]> = {
  Biryani: ["/images/biryani-chicken.jpg", "/images/biryani-veg.jpg"],
  "South Indian": ["/images/masala-dosa.jpg", "/images/idli-vada.jpg", "/images/south-thali.jpg"],
  "North Indian": [
    "/images/butter-chicken.jpg",
    "/images/paneer-curry.jpg",
    "/images/chole-bhature.jpg",
    "/images/dal-makhani.jpg",
    "/images/aloo-paratha.jpg",
  ],
  Chinese: ["/images/chilli-paneer.jpg", "/images/chinese-noodles.jpg", "/images/fried-rice.jpg"],
  Seafood: ["/images/seafood-curry.jpg", "/images/fish-fry.jpg"],
  Desserts: ["/images/gulab-jamun.jpg", "/images/rasmalai.jpg", "/images/brownie-dessert.jpg"],
  Healthy: ["/images/healthy-bowl.jpg", "/images/south-thali.jpg"],
  "Street Food": ["/images/pav-bhaji.jpg", "/images/pani-puri.jpg", "/images/vada-pav.jpg", "/images/kathi-roll.jpg"],
};

function hashIndex(seed: string, length: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return length > 0 ? h % length : 0;
}

/** Resolve a consistent, appetizing photo for a restaurant card or cover hero. */
export function getRestaurantImage(cuisine?: string, restaurantId?: string): string {
  const pool = (cuisine && CUISINE_IMAGES[cuisine]) || [
    "/images/biryani-chicken.jpg",
    "/images/paneer-curry.jpg",
    "/images/masala-dosa.jpg",
  ];
  return pool[hashIndex(restaurantId || cuisine || "default", pool.length)];
}

/** Normalize variant suffixes like "(Combo)", "(Large)", "(Regular)", "(Special)". */
export function stripDishVariant(name: string): string {
  return name.replace(/\s*\((Combo|Large|Regular|Special)\)\s*$/i, "").trim().toLowerCase();
}

/** Resolve a strictly relevant photograph for any dish in the dataset. */
export function getDishImage(dishName: string, cuisineFallback?: string): string {
  const n = stripDishVariant(dishName);

  // Biryani family
  if (n.includes("paneer biryani") || n.includes("veg dum biryani") || n.includes("veg biryani")) {
    return "/images/biryani-veg.jpg";
  }
  if (n.includes("biryani")) {
    return "/images/biryani-chicken.jpg";
  }

  // South Indian family
  if (n.includes("dosa")) return "/images/masala-dosa.jpg";
  if (n.includes("idli") || (n.includes("vada") && !n.includes("vada pav"))) {
    return "/images/idli-vada.jpg";
  }
  if (
    n.includes("thali") ||
    n.includes("lemon rice") ||
    n.includes("upma") ||
    n.includes("khichdi") ||
    n.includes("rasam") ||
    n.includes("curd rice")
  ) {
    return "/images/south-thali.jpg";
  }

  // North Indian family
  if (n.includes("butter chicken") || n.includes("chettinad chicken")) return "/images/butter-chicken.jpg";
  if (n.includes("rogan josh") || n.includes("mutton")) return "/images/mutton-rogan.jpg";
  if (n.includes("dal makhani") || n.includes("jeera rice")) return "/images/dal-makhani.jpg";
  if (n.includes("chole bhature")) return "/images/chole-bhature.jpg";
  if (n.includes("paratha")) return "/images/aloo-paratha.jpg";
  if (n.includes("kadai paneer") || n.includes("paneer butter masala")) return "/images/paneer-curry.jpg";

  // Chinese family
  if (n.includes("noodles")) return "/images/chinese-noodles.jpg";
  if (n.includes("fried rice")) return "/images/fried-rice.jpg";
  if (n.includes("chilli paneer") || n.includes("manchurian") || n.includes("kung pao")) {
    return "/images/chilli-paneer.jpg";
  }

  // Street Food family
  if (n.includes("pav bhaji")) return "/images/pav-bhaji.jpg";
  if (n.includes("vada pav") || n.includes("dabeli")) return "/images/vada-pav.jpg";
  if (n.includes("pani puri") || n.includes("bhel puri") || n.includes("chaat")) return "/images/pani-puri.jpg";
  if (n.includes("kathi roll") || n.includes("roll")) return "/images/kathi-roll.jpg";

  // Seafood family
  if (n.includes("fish fry")) return "/images/fish-fry.jpg";
  if (n.includes("prawn") || n.includes("crab")) return "/images/seafood-curry.jpg";

  // Desserts family
  if (n.includes("gulab jamun")) return "/images/gulab-jamun.jpg";
  if (n.includes("rasmalai") || n.includes("chikki")) return "/images/rasmalai.jpg";
  if (n.includes("brownie") || n.includes("custard")) return "/images/brownie-dessert.jpg";

  // Healthy family
  if (
    n.includes("salad") ||
    n.includes("quinoa") ||
    n.includes("grilled chicken bowl") ||
    n.includes("sprouts")
  ) {
    return "/images/healthy-bowl.jpg";
  }

  // Pizza / burger / drink keywords
  if (n.includes("pizza")) return "/images/pizza-tile.jpg";
  if (n.includes("burger")) return "/images/burger-tile.jpg";
  if (
    n.includes("lassi") ||
    n.includes("chai") ||
    n.includes("juice") ||
    n.includes("coffee") ||
    n.includes("tea")
  ) {
    return "/images/beverage-tile.jpg";
  }

  return getRestaurantImage(cuisineFallback, dishName);
}

/** Deterministic promotional badge purely for visual merchandising (based on real ID/price band). */
export function getRestaurantOffer(restaurantId: string, priceBand: number): string {
  const num = parseInt(restaurantId.replace(/\D/g, ""), 10) || 1;
  if (num % 5 === 0) return "FREE DELIVERY";
  if (num % 3 === 0) return "40% OFF up to ₹80";
  if (num % 2 === 0) return `FLAT ₹${priceBand * 25 + 25} OFF`;
  return "20% OFF above ₹299";
}

/** Approximate price-for-two formatted from dataset min/avg price or price_band. */
export function formatPriceForTwo(
  priceBand: number,
  avgPrice?: number | null
): string {
  if (avgPrice && avgPrice > 0) {
    const est = Math.round((avgPrice * 2) / 50) * 50;
    return `₹${Math.max(200, est)} for two`;
  }
  const map: Record<number, string> = {
    1: "₹300 for two",
    2: "₹500 for two",
    3: "₹750 for two",
    4: "₹1,100 for two",
  };
  return map[priceBand] || "₹500 for two";
}

/** Human-friendly menu section grouping for the Restaurant Details page. */
export function getDishSection(dishName: string, cuisine?: string): string {
  const n = stripDishVariant(dishName);
  if (n.includes("biryani")) return "Biryani";
  if (
    n.includes("gulab jamun") ||
    n.includes("rasmalai") ||
    n.includes("brownie") ||
    n.includes("custard") ||
    n.includes("chikki")
  ) {
    return "Desserts";
  }
  if (
    n.includes("lassi") ||
    n.includes("chai") ||
    n.includes("juice") ||
    n.includes("tea") ||
    n.includes("coffee")
  ) {
    return "Beverages";
  }
  if (
    n.includes("dosa") ||
    n.includes("idli") ||
    (n.includes("vada") && !n.includes("pav")) ||
    n.includes("upma") ||
    n.includes("lemon rice") ||
    n.includes("thali")
  ) {
    return "South Indian";
  }
  if (
    n.includes("chilli") ||
    n.includes("manchurian") ||
    n.includes("roll") ||
    n.includes("pani puri") ||
    n.includes("bhel") ||
    n.includes("chaat") ||
    n.includes("fish fry") ||
    n.includes("vada pav") ||
    n.includes("dabeli")
  ) {
    return "Starters";
  }
  if (cuisine === "Desserts") return "Desserts";
  return "Main Course";
}

/** Graceful short culinary description when the dataset lacks a dish description. */
export function getDishDescription(dish: {
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  prep_minutes: number;
}): string {
  const spiceText =
    dish.spice_level >= 4
      ? "Bold and fiery spice blend"
      : dish.spice_level === 3
      ? "Medium-spiced house masala"
      : dish.spice_level === 2
      ? "Lightly spiced & aromatic"
      : "Mild, comforting & gently seasoned";
  const jainNote = dish.jain_friendly ? " · Jain-friendly preparation" : "";
  return `${spiceText}, freshly prepared to order in ${dish.prep_minutes} mins${jainNote}.`;
}
