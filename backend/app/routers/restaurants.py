from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Dish, Restaurant, User
from ..security import get_current_user
from ..services import commerce
from ..services.locations import CITY_LOCALITIES, DEFAULT_DELIVERY_RADIUS_KM

router = APIRouter(prefix="/api", tags=["Restaurants & Menu"])


@router.get("/meta/locations")
def get_locations():
    return {
        "cities": list(CITY_LOCALITIES.keys()),
        "localities": CITY_LOCALITIES,
        "default_delivery_radius_km": DEFAULT_DELIVERY_RADIUS_KM,
        "dataset_has_locality": False,
        "note": (
            "The competition dataset provides city and GPS coordinates (lat/lng) per restaurant. "
            "Selecting a locality filters outlets within the real Haversine delivery radius and recalculates ETA."
        ),
    }


@router.get("/meta/filters")
def get_filter_options(db: Session = Depends(get_db)):
    cities = sorted([r[0] for r in db.query(Restaurant.city).distinct().all()])
    cuisines = sorted([r[0] for r in db.query(Restaurant.cuisine).distinct().all()])
    return {
        "cities": cities,
        "cuisines": cuisines,
        "allergens": ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"],
        "diets": ["veg", "nonveg", "jain", "eggetarian"],
    }


@router.get("/restaurants")
def list_restaurants(
    query: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    veg_only: bool = Query(default=False),
    jain_only: bool = Query(default=False),
    max_price: Optional[float] = Query(default=None, gt=0),
    min_rating: Optional[float] = Query(default=None, ge=0, le=5),
    max_eta_minutes: Optional[int] = Query(default=None, gt=0),
    open_only: bool = Query(default=False),
    price_band: Optional[int] = Query(default=None, ge=1, le=4),
    locality: Optional[str] = Query(default=None),
    max_distance_km: Optional[float] = Query(default=None, gt=0, le=100),
    limit: int = Query(default=50, ge=1, le=120),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return commerce.search_restaurants(
        db=db,
        user=current_user,
        query=query,
        city=city,
        cuisine=cuisine,
        veg_only=veg_only,
        jain_only=jain_only,
        max_price=max_price,
        min_rating=min_rating,
        max_eta_minutes=max_eta_minutes,
        open_only=open_only,
        price_band=price_band,
        locality=locality,
        max_distance_km=max_distance_km,
        limit=limit,
    )


@router.get("/restaurants/{restaurant_id}")
def get_restaurant_detail(
    restaurant_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.get_menu(db=db, user=current_user, restaurant_id=restaurant_id)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.get("/restaurants/{restaurant_id}/menu")
def get_restaurant_menu(
    restaurant_id: str,
    diet: Optional[str] = Query(default=None),
    max_price: Optional[float] = Query(default=None, gt=0),
    min_spice: Optional[int] = Query(default=None, ge=0, le=5),
    max_spice: Optional[int] = Query(default=None, ge=0, le=5),
    exclude_allergens: Optional[str] = Query(
        default=None, description="Comma-separated allergen list"
    ),
    query: Optional[str] = Query(default=None),
    only_compatible: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    excl = [a.strip() for a in exclude_allergens.split(",")] if exclude_allergens else None
    try:
        return commerce.get_menu(
            db=db,
            user=current_user,
            restaurant_id=restaurant_id,
            diet=diet,
            max_price=max_price,
            min_spice=min_spice,
            max_spice=max_spice,
            exclude_allergens=excl,
            query=query,
            only_compatible=only_compatible,
        )
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.get("/dishes/popular")
def get_popular_dishes(
    city: Optional[str] = Query(default=None),
    limit: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = commerce.get_user_profile(db, current_user)
    target_city = city or profile.city
    dishes = commerce.search_dishes(
        db=db,
        user=current_user,
        city=target_city,
        open_only=True,
        only_compatible=True,
        limit=limit,
    )
    return {"city": target_city, "dishes": dishes}


@router.get("/dishes/{dish_id}")
def get_dish_detail(
    dish_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    dish = (
        db.query(Dish)
        .options(joinedload(Dish.restaurant))
        .filter(Dish.id == dish_id.strip().upper())
        .first()
    )
    if not dish:
        raise HTTPException(status_code=404, detail=f"Dish '{dish_id}' not found.")
    profile = commerce.get_user_profile(db, current_user)
    return commerce._serialize_dish(dish, profile, restaurant=dish.restaurant)
