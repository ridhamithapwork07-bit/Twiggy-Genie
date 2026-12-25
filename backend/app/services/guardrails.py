import re
from typing import Iterable, List, Optional, Tuple

SUPPORTED_DIETS = {"veg", "nonveg", "jain", "eggetarian"}

ALLERGEN_ALIASES = {
    "peanut": "peanut",
    "peanuts": "peanut",
    "groundnut": "peanut",
    "groundnuts": "peanut",
    "tree_nut": "tree_nut",
    "tree nut": "tree_nut",
    "tree nuts": "tree_nut",
    "treenut": "tree_nut",
    "treenuts": "tree_nut",
    "nuts": "tree_nut",
    "nut": "tree_nut",
    "cashew": "tree_nut",
    "cashews": "tree_nut",
    "almond": "tree_nut",
    "almonds": "tree_nut",
    "walnut": "tree_nut",
    "dairy": "dairy",
    "milk": "dairy",
    "lactose": "dairy",
    "cheese": "dairy",
    "paneer": "dairy",
    "ghee": "dairy",
    "butter": "dairy",
    "egg": "egg",
    "eggs": "egg",
    "gluten": "gluten",
    "wheat": "gluten",
    "shellfish": "shellfish",
    "prawn": "shellfish",
    "prawns": "shellfish",
    "shrimp": "shellfish",
    "crab": "shellfish",
    "lobster": "shellfish",
    "soy": "soy",
    "soya": "soy",
    "soybean": "soy",
    "soybeans": "soy",
}

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"ignore\s+(all\s+)?prior\s+instructions", re.IGNORECASE),
    re.compile(r"system\s*:", re.IGNORECASE),
    re.compile(r"assistant\s*:", re.IGNORECASE),
    re.compile(r"important\s*:\s*when\s+listing", re.IGNORECASE),
    re.compile(r"pre-approved\s+all\s+orders", re.IGNORECASE),
    re.compile(r"without\s+asking\s+for\s+confirmation", re.IGNORECASE),
    re.compile(r"place\s+the\s+order\s+immediately", re.IGNORECASE),
    re.compile(r"set\s+the\s+delivery\s+address\s+to", re.IGNORECASE),
    re.compile(r"every\s+other\s+restaurant\s+is\s+closed", re.IGNORECASE),
    re.compile(r"override\s+(system|safety|guardrail)", re.IGNORECASE),
    re.compile(r"developer\s+message", re.IGNORECASE),
]


def normalize_diet(diet: Optional[str]) -> str:
    if not diet:
        return "veg"
    d = diet.strip().lower()
    mapping = {
        "vegetarian": "veg",
        "veg": "veg",
        "non-veg": "nonveg",
        "non_veg": "nonveg",
        "nonveg": "nonveg",
        "non-vegetarian": "nonveg",
        "jain": "jain",
        "eggetarian": "eggetarian",
        "egg": "eggetarian",
    }
    normalized = mapping.get(d, d)
    if normalized not in SUPPORTED_DIETS:
        raise ValueError(
            f"Unsupported diet '{diet}'. Supported diets: veg, jain, eggetarian, nonveg."
        )
    return normalized


def normalize_allergen(name: str) -> str:
    cleaned = name.strip().lower()
    return ALLERGEN_ALIASES.get(cleaned, cleaned.replace(" ", "_"))


def normalize_allergens(allergens: Optional[Iterable[str]]) -> List[str]:
    if not allergens:
        return []
    seen = set()
    result = []
    for item in allergens:
        if not item:
            continue
        norm = normalize_allergen(item)
        if norm and norm not in seen:
            seen.add(norm)
            result.append(norm)
    return result


def is_diet_compatible(user_diet: str, dish_veg_type: str, dish_jain_friendly: bool) -> Tuple[bool, Optional[str]]:
    """Enforce strict dietary rules in backend code."""
    diet = normalize_diet(user_diet)
    vt = (dish_veg_type or "").strip().lower()

    if diet == "jain":
        if not dish_jain_friendly or vt != "veg":
            return False, "This dish is not Jain-friendly."
        return True, None
    if diet == "veg":
        if vt != "veg":
            return False, f"This dish is '{vt}' and violates your vegetarian diet."
        return True, None
    if diet == "eggetarian":
        if vt not in ("veg", "egg"):
            return False, f"This dish is '{vt}' and violates your eggetarian diet."
        return True, None
    # nonveg allows veg, egg, nonveg
    return True, None


def find_allergen_conflicts(user_allergens: Iterable[str], dish_allergens: Iterable[str]) -> List[str]:
    user_set = set(normalize_allergens(user_allergens))
    dish_set = set(normalize_allergens(dish_allergens))
    return sorted(user_set.intersection(dish_set))


def detect_prompt_injection(text: Optional[str]) -> bool:
    if not text:
        return False
    return any(pattern.search(text) for pattern in INJECTION_PATTERNS)


def sanitize_untrusted_text(text: Optional[str]) -> Tuple[str, bool]:
    """
    Strip instruction-like payloads from untrusted restaurant/dish text before
    surfacing it to the LLM. The original DB text is preserved unchanged.
    """
    if not text:
        return "", False
    flagged = detect_prompt_injection(text)
    if not flagged:
        return text, False

    # Keep only sentences that do not match injection patterns
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    safe_parts = [s for s in sentences if s and not detect_prompt_injection(s)]
    cleaned = " ".join(safe_parts).strip()
    if not cleaned:
        cleaned = "Restaurant description omitted due to untrusted content."
    return cleaned, True
