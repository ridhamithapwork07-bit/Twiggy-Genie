import hashlib
import json
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from ..config import settings
from ..models import (
    Cart,
    CartItem,
    Dish,
    Order,
    OrderConfirmation,
    OrderItem,
    Restaurant,
    User,
    UserProfile,
    new_id,
    utcnow,
)
from .guardrails import (
    find_allergen_conflicts,
    is_diet_compatible,
    normalize_allergens,
    normalize_diet,
    sanitize_untrusted_text,
)

# Default reference coordinates per city when user has not set explicit GPS
CITY_COORDS: Dict[str, Tuple[float, float]] = {
    "bengaluru": (12.9716, 77.5946),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "pune": (18.5204, 73.8567),
}

ORDER_STAGES = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
]


class CommerceError(Exception):
    def __init__(self, message: str, code: str = "COMMERCE_ERROR", status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def get_user_profile(db: Session, user: User) -> UserProfile:
    if user.profile is not None:
        return user.profile
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if not profile:
        coords = CITY_COORDS.get("bengaluru", (12.9716, 77.5946))
        profile = UserProfile(
            user_id=user.id,
            city="Bengaluru",
            address="MG Road, Bengaluru",
            lat=coords[0],
            lng=coords[1],
            diet="veg",
            allergens=[],
            default_budget=500.0,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def get_user_coords(profile: UserProfile) -> Tuple[float, float]:
    if profile.lat is not None and profile.lng is not None:
        return profile.lat, profile.lng
    return CITY_COORDS.get((profile.city or "bengaluru").strip().lower(), (12.9716, 77.5946))


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_eta_minutes(
    prep_minutes: int,
    rest_lat: float,
    rest_lng: float,
    user_lat: float,
    user_lng: float,
) -> Tuple[int, float]:
    dist_km = haversine_km(user_lat, user_lng, rest_lat, rest_lng)
    # Realistic intra-city travel time (~2.5 min/km, capped for inter-city browsing)
    travel_minutes = max(4, min(45, round(dist_km * 2.5)))
    return int(prep_minutes) + int(travel_minutes), round(dist_km, 2)


def compute_fees(subtotal: float) -> Dict[str, float]:
    subtotal = round(float(subtotal), 2)
    if subtotal <= 0:
        return {
            "subtotal": 0.0,
            "delivery_fee": 0.0,
            "platform_fee": 0.0,
            "tax": 0.0,
            "total": 0.0,
        }
    delivery_fee = round(settings.DELIVERY_FEE, 2)
    platform_fee = round(settings.PLATFORM_FEE, 2)
    tax = round(subtotal * settings.GST_RATE, 2)
    total = round(subtotal + delivery_fee + platform_fee + tax, 2)
    return {
        "subtotal": subtotal,
        "delivery_fee": delivery_fee,
        "platform_fee": platform_fee,
        "tax": tax,
        "total": total,
    }


def _compute_cart_hash(cart: Cart) -> str:
    payload = [
        {
            "dish_id": item.dish_id,
            "quantity": item.quantity,
            "unit_price": round(float(item.unit_price), 2),
        }
        for item in sorted(cart.items, key=lambda x: x.dish_id)
    ]
    raw = json.dumps(
        {"restaurant_id": cart.restaurant_id, "items": payload},
        sort_keys=True,
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _serialize_dish(
    dish: Dish,
    profile: UserProfile,
    restaurant: Optional[Restaurant] = None,
    sanitize: bool = False,
) -> Dict[str, Any]:
    rest = restaurant or dish.restaurant
    u_lat, u_lng = get_user_coords(profile)
    eta = None
    if rest is not None:
        eta, _ = compute_eta_minutes(dish.prep_minutes, rest.lat, rest.lng, u_lat, u_lng)

    diet_ok, diet_reason = is_diet_compatible(profile.diet, dish.veg_type, dish.jain_friendly)
    allergen_conflicts = find_allergen_conflicts(profile.allergens or [], dish.allergens or [])

    compatible = diet_ok and not allergen_conflicts
    reason = None
    if not diet_ok:
        reason = diet_reason
    elif allergen_conflicts:
        reason = f"Contains restricted allergen(s): {', '.join(allergen_conflicts)}."

    return {
        "id": dish.id,
        "restaurant_id": dish.restaurant_id,
        "restaurant_name": rest.name if rest else None,
        "name": dish.name,
        "veg_type": dish.veg_type,
        "jain_friendly": bool(dish.jain_friendly),
        "spice_level": int(dish.spice_level),
        "allergens": list(dish.allergens or []),
        "price": round(float(dish.price), 2),
        "prep_minutes": int(dish.prep_minutes),
        "rating": round(float(dish.rating), 1),
        "eta_minutes": eta,
        "compatible_with_profile": compatible,
        "restriction_reason": reason,
    }


def _serialize_restaurant(
    rest: Restaurant,
    profile: UserProfile,
    avg_prep: float = 16.0,
    veg_count: int = 0,
    jain_count: int = 0,
    min_price: Optional[float] = None,
    avg_price: Optional[float] = None,
    sanitize_description: bool = False,
    ref_coords: Optional[Tuple[float, float]] = None,
) -> Dict[str, Any]:
    from .locations import nearest_locality_label

    u_lat, u_lng = ref_coords if ref_coords else get_user_coords(profile)
    eta, dist_km = compute_eta_minutes(round(avg_prep or 16), rest.lat, rest.lng, u_lat, u_lng)
    desc, flagged = sanitize_untrusted_text(rest.description) if sanitize_description else (rest.description, False)
    return {
        "id": rest.id,
        "name": rest.name,
        "city": rest.city,
        "nearest_locality": nearest_locality_label(rest.city, rest.lat, rest.lng),
        "cuisine": rest.cuisine,
        "description": desc,
        "lat": rest.lat,
        "lng": rest.lng,
        "rating": round(float(rest.rating), 1),
        "open_hours": rest.open_hours,
        "is_open": bool(rest.is_open),
        "price_band": int(rest.price_band),
        "eta_minutes": eta,
        "distance_km": dist_km,
        "veg_dish_count": int(veg_count),
        "jain_dish_count": int(jain_count),
        "min_price": round(float(min_price), 2) if min_price is not None else None,
        "avg_price": round(float(avg_price), 2) if avg_price is not None else None,
        "safety_flagged": flagged,
    }


def search_restaurants(
    db: Session,
    user: User,
    query: Optional[str] = None,
    city: Optional[str] = None,
    cuisine: Optional[str] = None,
    veg_only: bool = False,
    jain_only: bool = False,
    max_price: Optional[float] = None,
    min_rating: Optional[float] = None,
    max_eta_minutes: Optional[int] = None,
    open_only: bool = False,
    price_band: Optional[int] = None,
    limit: int = 20,
    sanitize_descriptions: bool = False,
    locality: Optional[str] = None,
    max_distance_km: Optional[float] = None,
) -> Dict[str, Any]:
    from .locations import find_locality_coords

    profile = get_user_profile(db, user)
    target_city = (city or "").strip()
    ref_coords = find_locality_coords(target_city or profile.city, locality)
    if not ref_coords and target_city and target_city.lower() != (profile.city or "").lower():
        ref_coords = CITY_COORDS.get(target_city.lower())

    q = db.query(Restaurant)
    if target_city:
        q = q.filter(func.lower(Restaurant.city) == target_city.lower())
    if cuisine:
        q = q.filter(func.lower(Restaurant.cuisine).contains(cuisine.strip().lower()))
    if min_rating is not None:
        q = q.filter(Restaurant.rating >= min_rating)
    if open_only:
        q = q.filter(Restaurant.is_open.is_(True))
    if price_band is not None:
        q = q.filter(Restaurant.price_band <= price_band)
    if query:
        term = query.strip().lower()
        matching_rest_ids = (
            db.query(Dish.restaurant_id)
            .filter(func.lower(Dish.name).contains(term))
            .distinct()
        )
        q = q.filter(
            func.lower(Restaurant.name).contains(term)
            | func.lower(Restaurant.cuisine).contains(term)
            | Restaurant.id.in_(matching_rest_ids)
        )

    restaurants = q.order_by(Restaurant.is_open.desc(), Restaurant.rating.desc()).all()
    if not restaurants:
        return {"count": 0, "city_filter": target_city or None, "restaurants": []}

    rest_ids = [r.id for r in restaurants]
    stats_rows = (
        db.query(
            Dish.restaurant_id,
            func.avg(Dish.prep_minutes),
            func.min(Dish.price),
            func.avg(Dish.price),
            func.count(Dish.id),
        )
        .filter(Dish.restaurant_id.in_(rest_ids))
        .group_by(Dish.restaurant_id)
        .all()
    )
    stats_map = {row[0]: row for row in stats_rows}

    veg_counts = dict(
        db.query(Dish.restaurant_id, func.count(Dish.id))
        .filter(Dish.restaurant_id.in_(rest_ids), Dish.veg_type == "veg")
        .group_by(Dish.restaurant_id)
        .all()
    )
    jain_counts = dict(
        db.query(Dish.restaurant_id, func.count(Dish.id))
        .filter(Dish.restaurant_id.in_(rest_ids), Dish.jain_friendly.is_(True))
        .group_by(Dish.restaurant_id)
        .all()
    )

    results: List[Dict[str, Any]] = []
    for rest in restaurants:
        row = stats_map.get(rest.id)
        avg_prep = float(row[1]) if row and row[1] else 16.0
        min_price = float(row[2]) if row and row[2] is not None else None
        avg_price = float(row[3]) if row and row[3] is not None else None
        v_count = int(veg_counts.get(rest.id, 0))
        j_count = int(jain_counts.get(rest.id, 0))

        if veg_only and v_count == 0:
            continue
        if jain_only and j_count == 0:
            continue
        if max_price is not None and (min_price is None or min_price > max_price):
            continue

        item = _serialize_restaurant(
            rest,
            profile,
            avg_prep=avg_prep,
            veg_count=v_count,
            jain_count=j_count,
            min_price=min_price,
            avg_price=avg_price,
            sanitize_description=sanitize_descriptions,
            ref_coords=ref_coords,
        )
        if max_distance_km is not None and item["distance_km"] > max_distance_km:
            continue
        if max_eta_minutes is not None and item["eta_minutes"] > max_eta_minutes:
            continue
        results.append(item)

    # Sort open first; when locality selected sort by distance asc then rating desc
    if locality:
        results.sort(key=lambda r: (not r["is_open"], r["distance_km"], -r["rating"]))
    else:
        results.sort(key=lambda r: (not r["is_open"], -r["rating"], r["eta_minutes"]))
    capped = results[: max(1, min(limit, 120))]
    return {
        "count": len(capped),
        "total_matching": len(results),
        "city_filter": target_city or None,
        "locality_filter": locality or None,
        "max_distance_km": max_distance_km,
        "coverage_mode": "distance_radius" if (locality and max_distance_km) else ("city_only" if target_city else "all_cities"),
        "restaurants": capped,
    }


def get_menu(
    db: Session,
    user: User,
    restaurant_id: str,
    diet: Optional[str] = None,
    max_price: Optional[float] = None,
    min_spice: Optional[int] = None,
    max_spice: Optional[int] = None,
    exclude_allergens: Optional[List[str]] = None,
    query: Optional[str] = None,
    only_compatible: bool = False,
    sanitize_description: bool = False,
) -> Dict[str, Any]:
    profile = get_user_profile(db, user)
    rest = db.query(Restaurant).filter(Restaurant.id == restaurant_id.strip().upper()).first()
    if not rest:
        raise CommerceError(
            f"Restaurant '{restaurant_id}' not found.",
            code="RESTAURANT_NOT_FOUND",
            status_code=404,
        )

    dishes = (
        db.query(Dish)
        .filter(Dish.restaurant_id == rest.id)
        .order_by(Dish.rating.desc(), Dish.price.asc())
        .all()
    )

    effective_allergens = normalize_allergens(
        list(profile.allergens or []) + list(exclude_allergens or [])
    )
    diet_filter = normalize_diet(diet) if diet else None

    u_lat, u_lng = get_user_coords(profile)
    avg_prep = sum(d.prep_minutes for d in dishes) / len(dishes) if dishes else 16.0
    rest_out = _serialize_restaurant(
        rest,
        profile,
        avg_prep=avg_prep,
        veg_count=sum(1 for d in dishes if d.veg_type == "veg"),
        jain_count=sum(1 for d in dishes if d.jain_friendly),
        min_price=min((d.price for d in dishes), default=None),
        avg_price=(sum(d.price for d in dishes) / len(dishes)) if dishes else None,
        sanitize_description=sanitize_description,
    )

    out_dishes = []
    for dish in dishes:
        if query and query.strip().lower() not in dish.name.lower():
            continue
        if max_price is not None and dish.price > max_price:
            continue
        if min_spice is not None and dish.spice_level < min_spice:
            continue
        if max_spice is not None and dish.spice_level > max_spice:
            continue
        if diet_filter:
            ok, _ = is_diet_compatible(diet_filter, dish.veg_type, dish.jain_friendly)
            if not ok:
                continue
        if exclude_allergens and find_allergen_conflicts(exclude_allergens, dish.allergens or []):
            continue

        serialized = _serialize_dish(dish, profile, restaurant=rest)
        if only_compatible and not serialized["compatible_with_profile"]:
            continue
        out_dishes.append(serialized)

    return {
        "restaurant": rest_out,
        "applied_allergen_exclusions": effective_allergens,
        "dish_count": len(out_dishes),
        "dishes": out_dishes,
    }


def search_dishes(
    db: Session,
    user: User,
    query: Optional[str] = None,
    city: Optional[str] = None,
    max_price: Optional[float] = None,
    min_spice: Optional[int] = None,
    max_spice: Optional[int] = None,
    max_eta_minutes: Optional[int] = None,
    open_only: bool = True,
    only_compatible: bool = True,
    limit: int = 20,
) -> List[Dict[str, Any]]:
    profile = get_user_profile(db, user)
    q = db.query(Dish).join(Restaurant, Dish.restaurant_id == Restaurant.id).options(joinedload(Dish.restaurant))
    if open_only:
        q = q.filter(Restaurant.is_open.is_(True))
    if city:
        q = q.filter(func.lower(Restaurant.city) == city.strip().lower())
    if max_price is not None:
        q = q.filter(Dish.price <= max_price)
    if min_spice is not None:
        q = q.filter(Dish.spice_level >= min_spice)
    if max_spice is not None:
        q = q.filter(Dish.spice_level <= max_spice)
    if query:
        q = q.filter(func.lower(Dish.name).contains(query.strip().lower()))

    dishes = q.order_by(Dish.rating.desc(), Dish.price.asc()).limit(250).all()
    results = []
    for d in dishes:
        s = _serialize_dish(d, profile, restaurant=d.restaurant)
        if only_compatible and not s["compatible_with_profile"]:
            continue
        if max_eta_minutes is not None and (s["eta_minutes"] is None or s["eta_minutes"] > max_eta_minutes):
            continue
        results.append(s)
        if len(results) >= limit:
            break
    return results


def _get_or_create_cart(db: Session, user: User) -> Cart:
    cart = (
        db.query(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.dish), joinedload(Cart.restaurant))
        .filter(Cart.user_id == user.id)
        .first()
    )
    if not cart:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def view_cart(db: Session, user: User) -> Dict[str, Any]:
    profile = get_user_profile(db, user)
    cart = _get_or_create_cart(db, user)

    if not cart.items:
        return {
            "cart_id": cart.id,
            "restaurant_id": None,
            "restaurant_name": None,
            "restaurant_is_open": None,
            "item_count": 0,
            "items": [],
            "subtotal": 0.0,
            "delivery_fee": 0.0,
            "platform_fee": 0.0,
            "tax": 0.0,
            "total": 0.0,
            "eta_minutes": 0,
            "requires_high_value_ack": False,
        }

    rest = cart.restaurant or db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
    items_out = []
    subtotal = 0.0
    max_prep = 10
    total_qty = 0

    for item in cart.items:
        dish = item.dish
        line_total = round(float(item.unit_price) * int(item.quantity), 2)
        subtotal += line_total
        total_qty += int(item.quantity)
        max_prep = max(max_prep, int(dish.prep_minutes))
        items_out.append(
            {
                "cart_item_id": item.id,
                "dish_id": dish.id,
                "name": dish.name,
                "veg_type": dish.veg_type,
                "jain_friendly": bool(dish.jain_friendly),
                "spice_level": int(dish.spice_level),
                "allergens": list(dish.allergens or []),
                "quantity": int(item.quantity),
                "unit_price": round(float(item.unit_price), 2),
                "line_total": line_total,
                "prep_minutes": int(dish.prep_minutes),
            }
        )

    fees = compute_fees(subtotal)
    u_lat, u_lng = get_user_coords(profile)
    eta = 0
    if rest:
        eta, _ = compute_eta_minutes(max_prep, rest.lat, rest.lng, u_lat, u_lng)

    return {
        "cart_id": cart.id,
        "restaurant_id": rest.id if rest else cart.restaurant_id,
        "restaurant_name": rest.name if rest else None,
        "restaurant_is_open": bool(rest.is_open) if rest else None,
        "item_count": total_qty,
        "items": items_out,
        **fees,
        "eta_minutes": eta,
        "requires_high_value_ack": fees["total"] > settings.HIGH_VALUE_THRESHOLD,
    }


def add_to_cart(
    db: Session,
    user: User,
    dish_id: str,
    quantity: int = 1,
    notes: str = "",
    replace_restaurant: bool = False,
) -> Dict[str, Any]:
    if quantity < 1 or quantity > 50:
        raise CommerceError("Quantity must be between 1 and 50.", code="INVALID_QUANTITY", status_code=400)

    profile = get_user_profile(db, user)
    dish = (
        db.query(Dish)
        .options(joinedload(Dish.restaurant))
        .filter(Dish.id == dish_id.strip().upper())
        .first()
    )
    if not dish:
        raise CommerceError(f"Dish '{dish_id}' not found.", code="DISH_NOT_FOUND", status_code=404)

    rest = dish.restaurant
    if not rest or not rest.is_open:
        raise CommerceError(
            f"Restaurant '{rest.name if rest else dish.restaurant_id}' is currently closed and cannot accept orders.",
            code="RESTAURANT_CLOSED",
            status_code=400,
        )

    # Code-level guardrail: Dietary restriction
    diet_ok, diet_reason = is_diet_compatible(profile.diet, dish.veg_type, dish.jain_friendly)
    if not diet_ok:
        raise CommerceError(
            f"Blocked by dietary guardrail: '{dish.name}' ({dish.veg_type}) cannot be added. {diet_reason}",
            code="DIET_VIOLATION",
            status_code=400,
        )

    # Code-level guardrail: Allergen restriction
    conflicts = find_allergen_conflicts(profile.allergens or [], dish.allergens or [])
    if conflicts:
        raise CommerceError(
            f"Blocked by allergen guardrail: '{dish.name}' contains {', '.join(conflicts)}, which is in your allergen profile.",
            code="ALLERGEN_VIOLATION",
            status_code=400,
        )

    cart = _get_or_create_cart(db, user)

    if cart.items and cart.restaurant_id and cart.restaurant_id != rest.id:
        if not replace_restaurant:
            raise CommerceError(
                f"Your cart currently contains items from '{cart.restaurant.name if cart.restaurant else cart.restaurant_id}'. Clear your cart or confirm replacing it to order from '{rest.name}'.",
                code="DIFFERENT_RESTAURANT",
                status_code=409,
            )
        db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
        cart.restaurant_id = rest.id
    elif not cart.restaurant_id:
        cart.restaurant_id = rest.id

    existing = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.dish_id == dish.id)
        .first()
    )
    if existing:
        existing.quantity = min(50, existing.quantity + quantity)
        existing.unit_price = dish.price
        if notes:
            existing.notes = notes
    else:
        db.add(
            CartItem(
                cart_id=cart.id,
                dish_id=dish.id,
                quantity=quantity,
                unit_price=dish.price,
                notes=notes or "",
            )
        )

    cart.updated_at = utcnow()
    db.commit()
    return view_cart(db, user)


def update_cart_item(db: Session, user: User, cart_item_id: str, quantity: int) -> Dict[str, Any]:
    cart = _get_or_create_cart(db, user)
    item = (
        db.query(CartItem)
        .filter(CartItem.id == cart_item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not item:
        raise CommerceError("Cart item not found.", code="CART_ITEM_NOT_FOUND", status_code=404)

    if quantity <= 0:
        db.delete(item)
    else:
        item.quantity = min(50, quantity)
    db.flush()

    remaining = db.query(CartItem).filter(CartItem.cart_id == cart.id).count()
    if remaining == 0:
        cart.restaurant_id = None
    cart.updated_at = utcnow()
    db.commit()
    return view_cart(db, user)


def remove_cart_item_by_dish(db: Session, user: User, dish_id: str) -> Dict[str, Any]:
    cart = _get_or_create_cart(db, user)
    item = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.dish_id == dish_id.strip().upper())
        .first()
    )
    if not item:
        raise CommerceError(f"Dish '{dish_id}' is not in your cart.", code="CART_ITEM_NOT_FOUND", status_code=404)
    return update_cart_item(db, user, item.id, 0)


def clear_cart(db: Session, user: User) -> Dict[str, Any]:
    cart = _get_or_create_cart(db, user)
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = None
    cart.updated_at = utcnow()
    db.commit()
    return view_cart(db, user)


def _validate_cart_guardrails(db: Session, user: User, cart: Cart) -> Tuple[Restaurant, UserProfile]:
    profile = get_user_profile(db, user)
    if not cart.items:
        raise CommerceError("Your cart is empty.", code="EMPTY_CART", status_code=400)

    rest = db.query(Restaurant).filter(Restaurant.id == cart.restaurant_id).first()
    if not rest:
        raise CommerceError("Restaurant no longer exists.", code="RESTAURANT_NOT_FOUND", status_code=404)
    if not rest.is_open:
        raise CommerceError(
            f"Restaurant '{rest.name}' is currently closed and cannot accept orders.",
            code="RESTAURANT_CLOSED",
            status_code=400,
        )

    for item in cart.items:
        dish = item.dish
        diet_ok, diet_reason = is_diet_compatible(profile.diet, dish.veg_type, dish.jain_friendly)
        if not diet_ok:
            raise CommerceError(
                f"Order blocked: '{dish.name}' violates your dietary restriction ({diet_reason})",
                code="DIET_VIOLATION",
                status_code=400,
            )
        conflicts = find_allergen_conflicts(profile.allergens or [], dish.allergens or [])
        if conflicts:
            raise CommerceError(
                f"Order blocked: '{dish.name}' contains restricted allergen(s): {', '.join(conflicts)}.",
                code="ALLERGEN_VIOLATION",
                status_code=400,
            )

    return rest, profile


def preview_order(db: Session, user: User) -> Dict[str, Any]:
    cart = _get_or_create_cart(db, user)
    rest, profile = _validate_cart_guardrails(db, user, cart)

    cart_view = view_cart(db, user)
    cart_hash = _compute_cart_hash(cart)
    expires_at = utcnow() + timedelta(minutes=settings.CONFIRMATION_TTL_MINUTES)

    confirmation = OrderConfirmation(
        id=new_id("cnf_"),
        user_id=user.id,
        restaurant_id=rest.id,
        cart_hash=cart_hash,
        items_snapshot=cart_view["items"],
        subtotal=cart_view["subtotal"],
        delivery_fee=cart_view["delivery_fee"],
        platform_fee=cart_view["platform_fee"],
        tax=cart_view["tax"],
        total=cart_view["total"],
        eta_minutes=cart_view["eta_minutes"],
        delivery_address=profile.address or f"{profile.city}, India",
        requires_high_value_ack=cart_view["requires_high_value_ack"],
        is_used=False,
        expires_at=expires_at,
    )
    db.add(confirmation)
    db.commit()
    db.refresh(confirmation)

    msg = f"Preview ready! Total ₹{confirmation.total:.2f}, ETA {confirmation.eta_minutes} min."
    if confirmation.requires_high_value_ack:
        msg += f" NOTE: This order exceeds ₹{int(settings.HIGH_VALUE_THRESHOLD)}. Explicit high-value confirmation is required before placing."
    else:
        msg += " Please confirm to place this order."

    return {
        "confirmation_id": confirmation.id,
        "expires_at": _ensure_utc(confirmation.expires_at).isoformat(),
        "restaurant_id": rest.id,
        "restaurant_name": rest.name,
        "delivery_address": confirmation.delivery_address,
        "items": cart_view["items"],
        "subtotal": confirmation.subtotal,
        "delivery_fee": confirmation.delivery_fee,
        "platform_fee": confirmation.platform_fee,
        "tax": confirmation.tax,
        "total": confirmation.total,
        "eta_minutes": confirmation.eta_minutes,
        "requires_high_value_ack": confirmation.requires_high_value_ack,
        "diet_verified": True,
        "allergens_verified": True,
        "message": msg,
    }


def _advance_order_status_if_needed(db: Session, order: Order) -> Order:
    if order.status in ("DELIVERED", "CANCELLED"):
        return order
    placed = _ensure_utc(order.placed_at)
    elapsed_sec = max(0.0, (utcnow() - placed).total_seconds())
    stage_idx = min(len(ORDER_STAGES) - 1, int(elapsed_sec // max(5, settings.ORDER_STAGE_SECONDS)))
    new_status = ORDER_STAGES[stage_idx]
    if new_status != order.status:
        order.status = new_status
        order.updated_at = utcnow()
        if new_status == "DELIVERED":
            order.delivered_at = utcnow()
        db.commit()
        db.refresh(order)
    return order


def serialize_order(db: Session, order: Order) -> Dict[str, Any]:
    order = _advance_order_status_if_needed(db, order)
    rest = order.restaurant or db.query(Restaurant).filter(Restaurant.id == order.restaurant_id).first()
    stage_index = (
        ORDER_STAGES.index(order.status) if order.status in ORDER_STAGES else -1
    )
    return {
        "order_id": order.id,
        "restaurant_id": order.restaurant_id,
        "restaurant_name": rest.name if rest else order.restaurant_id,
        "status": order.status,
        "subtotal": round(float(order.subtotal), 2),
        "delivery_fee": round(float(order.delivery_fee), 2),
        "platform_fee": round(float(order.platform_fee), 2),
        "tax": round(float(order.tax), 2),
        "total": round(float(order.total), 2),
        "eta_minutes": int(order.eta_minutes),
        "delivery_address": order.delivery_address,
        "city": order.city,
        "cancellation_reason": order.cancellation_reason,
        "placed_at": _ensure_utc(order.placed_at).isoformat(),
        "updated_at": _ensure_utc(order.updated_at).isoformat(),
        "delivered_at": _ensure_utc(order.delivered_at).isoformat() if order.delivered_at else None,
        "stage_index": stage_index,
        "stages": ORDER_STAGES,
        "items": [
            {
                "dish_id": oi.dish_id,
                "dish_name": oi.dish_name,
                "veg_type": oi.veg_type,
                "spice_level": int(oi.spice_level),
                "quantity": int(oi.quantity),
                "unit_price": round(float(oi.unit_price), 2),
                "line_total": round(float(oi.line_total), 2),
            }
            for oi in order.items
        ],
    }


def place_order(
    db: Session,
    user: User,
    confirmation_id: str,
    confirm_high_value: bool = False,
) -> Dict[str, Any]:
    if not confirmation_id or not confirmation_id.strip():
        raise CommerceError(
            "A valid confirmation_id from preview_order is required before placing an order.",
            code="MISSING_CONFIRMATION",
            status_code=400,
        )

    cid = confirmation_id.strip()
    confirmation = (
        db.query(OrderConfirmation)
        .filter(OrderConfirmation.id == cid)
        .first()
    )
    if not confirmation:
        raise CommerceError(
            "Invalid confirmation_id. Please run preview_order first.",
            code="INVALID_CONFIRMATION",
            status_code=400,
        )

    if confirmation.user_id != user.id:
        raise CommerceError(
            "Forbidden: confirmation_id does not belong to the authenticated user.",
            code="FORBIDDEN_CONFIRMATION",
            status_code=403,
        )

    if confirmation.is_used:
        raise CommerceError(
            "This confirmation_id has already been used. Run preview_order again for a new confirmation.",
            code="CONFIRMATION_REUSED",
            status_code=409,
        )

    if utcnow() > _ensure_utc(confirmation.expires_at):
        raise CommerceError(
            "This confirmation_id has expired. Please run preview_order again.",
            code="CONFIRMATION_EXPIRED",
            status_code=400,
        )

    cart = _get_or_create_cart(db, user)
    rest, profile = _validate_cart_guardrails(db, user, cart)

    current_hash = _compute_cart_hash(cart)
    if current_hash != confirmation.cart_hash:
        raise CommerceError(
            "Your cart has changed since preview_order was generated. Please run preview_order again.",
            code="CART_MODIFIED",
            status_code=409,
        )

    if confirmation.requires_high_value_ack and not confirm_high_value:
        raise CommerceError(
            f"High-value order guardrail: this order total (₹{confirmation.total:.2f}) exceeds ₹{int(settings.HIGH_VALUE_THRESHOLD)}. Explicit second confirmation (confirm_high_value=true) is required.",
            code="HIGH_VALUE_CONFIRMATION_REQUIRED",
            status_code=400,
        )

    # Atomic conditional update to prevent concurrent reuse / race conditions
    updated_rows = (
        db.query(OrderConfirmation)
        .filter(
            OrderConfirmation.id == confirmation.id,
            OrderConfirmation.user_id == user.id,
            OrderConfirmation.is_used.is_(False),
        )
        .update({"is_used": True, "used_at": utcnow()}, synchronize_session=False)
    )
    if updated_rows != 1:
        db.rollback()
        raise CommerceError(
            "This confirmation_id has already been used.",
            code="CONFIRMATION_REUSED",
            status_code=409,
        )

    order = Order(
        id=new_id("ORD-").upper(),
        user_id=user.id,
        restaurant_id=rest.id,
        confirmation_id=confirmation.id,
        status="PLACED",
        subtotal=confirmation.subtotal,
        delivery_fee=confirmation.delivery_fee,
        platform_fee=confirmation.platform_fee,
        tax=confirmation.tax,
        total=confirmation.total,
        eta_minutes=confirmation.eta_minutes,
        delivery_address=confirmation.delivery_address or profile.address or f"{profile.city}, India",
        city=profile.city or rest.city,
        placed_at=utcnow(),
    )
    db.add(order)
    db.flush()

    for item in cart.items:
        dish = item.dish
        db.add(
            OrderItem(
                order_id=order.id,
                dish_id=dish.id,
                dish_name=dish.name,
                veg_type=dish.veg_type,
                spice_level=dish.spice_level,
                quantity=item.quantity,
                unit_price=item.unit_price,
                line_total=round(float(item.unit_price) * int(item.quantity), 2),
            )
        )

    # Empty the cart in the same transaction
    db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
    cart.restaurant_id = None
    cart.updated_at = utcnow()

    db.commit()
    db.refresh(order)
    return serialize_order(db, order)


def track_order(db: Session, user: User, order_id: str) -> Dict[str, Any]:
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant))
        .filter(Order.id == order_id.strip().upper())
        .first()
    )
    if not order:
        raise CommerceError(f"Order '{order_id}' not found.", code="ORDER_NOT_FOUND", status_code=404)
    if order.user_id != user.id:
        raise CommerceError(
            "Forbidden: you do not have access to this order.",
            code="FORBIDDEN_ORDER",
            status_code=403,
        )
    return serialize_order(db, order)


def list_orders(db: Session, user: User, limit: int = 30) -> List[Dict[str, Any]]:
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant))
        .filter(Order.user_id == user.id)
        .order_by(Order.placed_at.desc())
        .limit(limit)
        .all()
    )
    return [serialize_order(db, o) for o in orders]


def cancel_order(
    db: Session,
    user: User,
    order_id: str,
    reason: str = "Cancelled by user",
) -> Dict[str, Any]:
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.restaurant))
        .filter(Order.id == order_id.strip().upper())
        .first()
    )
    if not order:
        raise CommerceError(f"Order '{order_id}' not found.", code="ORDER_NOT_FOUND", status_code=404)
    if order.user_id != user.id:
        raise CommerceError(
            "Forbidden: you do not have access to this order.",
            code="FORBIDDEN_ORDER",
            status_code=403,
        )

    order = _advance_order_status_if_needed(db, order)
    if order.status == "CANCELLED":
        return serialize_order(db, order)
    if order.status in ("OUT_FOR_DELIVERY", "DELIVERED"):
        raise CommerceError(
            f"Order cannot be cancelled once it is '{order.status}'.",
            code="CANNOT_CANCEL",
            status_code=400,
        )

    order.status = "CANCELLED"
    order.cancellation_reason = reason[:255]
    order.updated_at = utcnow()
    db.commit()
    db.refresh(order)
    return serialize_order(db, order)
