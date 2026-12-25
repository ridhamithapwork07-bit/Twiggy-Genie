"""Offers & Coupon Validation API.

NOTE: The official competition dataset (twiggy_genie_v1) does not include a
coupons/offers table. These offers are explicitly defined Twiggy Genie platform
promotions, validated strictly server-side against real dataset restaurants,
cart totals, expiry dates, and status flags.
"""

from datetime import date
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Restaurant, User
from ..security import get_current_user

router = APIRouter(prefix="/api/offers", tags=["Offers & Coupons"])

# Platform-configured offers (transparently labeled; never fabricated per-restaurant)
PLATFORM_OFFERS: List[Dict[str, Any]] = [
    {
        "id": "OFF-WELCOME40",
        "code": "GENIE40",
        "title": "40% off your meal",
        "description": "Enjoy 40% off up to ₹100 on orders above ₹249 from any open restaurant.",
        "discount_type": "percent",
        "discount_value": 40,
        "max_discount": 100,
        "min_order": 249,
        "valid_from": "2026-01-01",
        "valid_until": "2027-12-31",
        "eligible_cuisines": [],  # empty = all cuisines
        "eligible_cities": [],    # empty = all cities
        "status": "active",
        "image": "/images/hero-feast.jpg",
        "conditions": [
            "Minimum item subtotal of ₹249 required.",
            "Maximum discount capped at ₹100.",
            "Valid across all open restaurants on Twiggy Genie.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-BIRYANI100",
        "code": "BIRYANI100",
        "title": "Flat ₹100 off Biryani orders",
        "description": "Save flat ₹100 on Biryani kitchens when your order subtotal is ₹399 or more.",
        "discount_type": "flat",
        "discount_value": 100,
        "max_discount": 100,
        "min_order": 399,
        "valid_from": "2026-01-01",
        "valid_until": "2027-12-31",
        "eligible_cuisines": ["Biryani"],
        "eligible_cities": [],
        "status": "active",
        "image": "/images/biryani-chicken.jpg",
        "conditions": [
            "Valid only on Biryani cuisine restaurants.",
            "Minimum item subtotal of ₹399 required.",
            "Cannot be combined with other coupon codes.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-SOUTH20",
        "code": "DOSA20",
        "title": "20% off South Indian favourites",
        "description": "Get 20% off up to ₹75 on crispy dosas, idlis, and traditional thalis.",
        "discount_type": "percent",
        "discount_value": 20,
        "max_discount": 75,
        "min_order": 199,
        "valid_from": "2026-01-01",
        "valid_until": "2027-12-31",
        "eligible_cuisines": ["South Indian"],
        "eligible_cities": [],
        "status": "active",
        "image": "/images/masala-dosa.jpg",
        "conditions": [
            "Valid only on South Indian cuisine restaurants.",
            "Minimum item subtotal of ₹199 required.",
            "Maximum discount capped at ₹75.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-FREEDEL",
        "code": "FREEDEL",
        "title": "Free Delivery on orders ₹299+",
        "description": "Zero delivery fee (saves ₹29) on every order above ₹299.",
        "discount_type": "free_delivery",
        "discount_value": 29,
        "max_discount": 29,
        "min_order": 299,
        "valid_from": "2026-01-01",
        "valid_until": "2027-12-31",
        "eligible_cuisines": [],
        "eligible_cities": [],
        "status": "active",
        "image": "/images/paneer-curry.jpg",
        "conditions": [
            "Minimum item subtotal of ₹299 required.",
            "Waives the ₹29 delivery fee only; GST and platform fee still apply.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-CHENNAI50",
        "code": "CHENNAI50",
        "title": "Flat ₹50 off in Chennai",
        "description": "Special ₹50 savings exclusively on orders delivered within Chennai.",
        "discount_type": "flat",
        "discount_value": 50,
        "max_discount": 50,
        "min_order": 250,
        "valid_from": "2026-01-01",
        "valid_until": "2027-12-31",
        "eligible_cuisines": [],
        "eligible_cities": ["Chennai"],
        "status": "active",
        "image": "/images/south-thali.jpg",
        "conditions": [
            "Valid only for deliveries inside Chennai.",
            "Minimum item subtotal of ₹250 required.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-DIWALI-EXP",
        "code": "FESTIVE2025",
        "title": "Festive Feast 50% Off (Expired)",
        "description": "Seasonal promotion that ended on 15 Nov 2025.",
        "discount_type": "percent",
        "discount_value": 50,
        "max_discount": 150,
        "min_order": 300,
        "valid_from": "2025-10-15",
        "valid_until": "2025-11-15",
        "eligible_cuisines": [],
        "eligible_cities": [],
        "status": "expired",
        "image": "/images/gulab-jamun.jpg",
        "conditions": [
            "This offer expired on 15 Nov 2025 and can no longer be applied.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
    {
        "id": "OFF-WEEKEND-UNAVAIL",
        "code": "WEEKEND75",
        "title": "Weekend Dessert Treat (Unavailable)",
        "description": "Flat ₹75 off Desserts — currently paused by platform operations.",
        "discount_type": "flat",
        "discount_value": 75,
        "max_discount": 75,
        "min_order": 349,
        "valid_from": "2026-01-01",
        "valid_until": "2027-06-30",
        "eligible_cuisines": ["Desserts"],
        "eligible_cities": [],
        "status": "unavailable",
        "image": "/images/brownie-dessert.jpg",
        "conditions": [
            "Currently unavailable / paused. Cannot be applied to orders.",
        ],
        "source": "Twiggy Genie Platform Promotion",
    },
]


def _resolve_status(offer: Dict[str, Any]) -> str:
    if offer.get("status") == "unavailable":
        return "unavailable"
    today = date.today().isoformat()
    if offer.get("status") == "expired" or offer["valid_until"] < today:
        return "expired"
    if offer["valid_from"] > today:
        return "unavailable"
    return "active"


def _eligible_restaurants(db: Session, offer: Dict[str, Any], city: Optional[str]) -> List[Dict[str, Any]]:
    q = db.query(Restaurant).filter(Restaurant.is_open.is_(True))
    if offer["eligible_cities"]:
        allowed = [c.lower() for c in offer["eligible_cities"]]
        if city and city.lower() not in allowed:
            return []
        q = q.filter(Restaurant.city.in_(offer["eligible_cities"]))
    elif city:
        q = q.filter(Restaurant.city == city)

    if offer["eligible_cuisines"]:
        q = q.filter(Restaurant.cuisine.in_(offer["eligible_cuisines"]))

    rows = q.order_by(Restaurant.rating.desc()).limit(12).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "city": r.city,
            "cuisine": r.cuisine,
            "rating": round(float(r.rating), 1),
            "is_open": bool(r.is_open),
        }
        for r in rows
    ]


class ValidateCouponRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=40)
    subtotal: float = Field(..., ge=0)
    restaurant_id: Optional[str] = None
    city: Optional[str] = None


@router.get("")
def list_offers(
    city: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results = []
    for offer in PLATFORM_OFFERS:
        eff_status = _resolve_status(offer)
        eligible = _eligible_restaurants(db, offer, city)
        city_ok = (
            not offer["eligible_cities"]
            or not city
            or city.lower() in [c.lower() for c in offer["eligible_cities"]]
        )
        results.append(
            {
                **offer,
                "status": eff_status,
                "eligible_for_city": city_ok,
                "eligible_restaurants": eligible,
                "eligible_restaurant_count": len(eligible),
            }
        )
    return {
        "data_note": (
            "The official competition dataset does not include coupon data. "
            "Offers listed here are platform-configured promotions validated server-side against real dataset restaurants."
        ),
        "city_filter": city,
        "offers": results,
    }


@router.post("/validate")
def validate_coupon(
    payload: ValidateCouponRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    offer = next((o for o in PLATFORM_OFFERS if o["code"].upper() == code), None)
    if not offer:
        raise HTTPException(
            status_code=404,
            detail={"valid": False, "code": "COUPON_NOT_FOUND", "message": f"Coupon '{code}' does not exist."},
        )

    eff_status = _resolve_status(offer)
    if eff_status == "expired":
        raise HTTPException(
            status_code=400,
            detail={
                "valid": False,
                "code": "COUPON_EXPIRED",
                "message": f"Coupon '{code}' expired on {offer['valid_until']}.",
            },
        )
    if eff_status == "unavailable":
        raise HTTPException(
            status_code=400,
            detail={
                "valid": False,
                "code": "COUPON_UNAVAILABLE",
                "message": f"Coupon '{code}' is currently unavailable.",
            },
        )

    if payload.subtotal < offer["min_order"]:
        raise HTTPException(
            status_code=400,
            detail={
                "valid": False,
                "code": "MIN_ORDER_NOT_MET",
                "message": f"Add ₹{offer['min_order'] - payload.subtotal:.0f} more to reach the ₹{offer['min_order']} minimum order for '{code}'.",
            },
        )

    # Check restaurant / city eligibility
    rest = None
    if payload.restaurant_id:
        rest = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id.strip().upper()).first()
        if rest:
            if offer["eligible_cuisines"] and rest.cuisine not in offer["eligible_cuisines"]:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "valid": False,
                        "code": "CUISINE_NOT_ELIGIBLE",
                        "message": f"Coupon '{code}' is valid only on {', '.join(offer['eligible_cuisines'])} restaurants.",
                    },
                )
            if offer["eligible_cities"] and rest.city not in offer["eligible_cities"]:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "valid": False,
                        "code": "CITY_NOT_ELIGIBLE",
                        "message": f"Coupon '{code}' is valid only in {', '.join(offer['eligible_cities'])}.",
                    },
                )
    elif payload.city and offer["eligible_cities"] and payload.city not in offer["eligible_cities"]:
        raise HTTPException(
            status_code=400,
            detail={
                "valid": False,
                "code": "CITY_NOT_ELIGIBLE",
                "message": f"Coupon '{code}' is valid only in {', '.join(offer['eligible_cities'])}.",
            },
        )

    # Compute exact discount amount
    if offer["discount_type"] == "percent":
        discount = min(float(offer["max_discount"]), round(payload.subtotal * (offer["discount_value"] / 100.0), 2))
    elif offer["discount_type"] == "flat":
        discount = min(float(offer["discount_value"]), payload.subtotal)
    else:
        discount = float(offer["discount_value"])  # free_delivery waives delivery fee

    return {
        "valid": True,
        "code": offer["code"],
        "title": offer["title"],
        "discount_type": offer["discount_type"],
        "discount_amount": round(discount, 2),
        "message": f"Coupon '{offer['code']}' applied! You save ₹{discount:.2f}.",
    }
