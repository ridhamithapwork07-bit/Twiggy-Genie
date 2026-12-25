"""Idempotent dataset importer for Twiggy Genie (v1).

Reads restaurants.json and dishes.json from data/extracted/twiggy_genie_v1
and upserts them into PostgreSQL/SQLAlchemy without duplicating rows and
preserving original IDs (R001..R120, D0001..D3000).
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.config import settings
from app.database import SessionLocal, init_db
from app.models import Dish, Restaurant


def seed_dataset(dataset_dir: Path | None = None) -> dict:
    data_path = dataset_dir or settings.DATASET_DIR
    restaurants_file = data_path / "restaurants.json"
    dishes_file = data_path / "dishes.json"

    if not restaurants_file.exists() or not dishes_file.exists():
        raise FileNotFoundError(
            f"Dataset files not found in {data_path}. Run backend/scripts/download_dataset.py first."
        )

    init_db()
    with open(restaurants_file, "r", encoding="utf-8") as f:
        restaurants_data = json.load(f)
    with open(dishes_file, "r", encoding="utf-8") as f:
        dishes_data = json.load(f)

    db = SessionLocal()
    r_inserted = r_updated = d_inserted = d_updated = 0
    try:
        existing_rests = {r.id: r for r in db.query(Restaurant).all()}
        for item in restaurants_data:
            rid = str(item["id"]).strip()
            if rid in existing_rests:
                obj = existing_rests[rid]
                obj.name = item["name"]
                obj.city = item["city"]
                obj.cuisine = item["cuisine"]
                obj.description = item.get("description", "")
                obj.lat = float(item["lat"])
                obj.lng = float(item["lng"])
                obj.rating = float(item["rating"])
                obj.open_hours = item.get("open_hours", "10:00-23:00")
                obj.is_open = bool(item.get("is_open", True))
                obj.price_band = int(item.get("price_band", 2))
                r_updated += 1
            else:
                db.add(
                    Restaurant(
                        id=rid,
                        name=item["name"],
                        city=item["city"],
                        cuisine=item["cuisine"],
                        description=item.get("description", ""),
                        lat=float(item["lat"]),
                        lng=float(item["lng"]),
                        rating=float(item["rating"]),
                        open_hours=item.get("open_hours", "10:00-23:00"),
                        is_open=bool(item.get("is_open", True)),
                        price_band=int(item.get("price_band", 2)),
                    )
                )
                r_inserted += 1
        db.commit()

        existing_dishes = {d.id: d for d in db.query(Dish).all()}
        for item in dishes_data:
            did = str(item["id"]).strip()
            allergens = item.get("allergens") or []
            if isinstance(allergens, str):
                allergens = [a.strip() for a in allergens.split(";") if a.strip()]
            if did in existing_dishes:
                obj = existing_dishes[did]
                obj.restaurant_id = str(item["restaurant_id"]).strip()
                obj.name = item["name"]
                obj.veg_type = item["veg_type"]
                obj.jain_friendly = bool(item.get("jain_friendly", False))
                obj.spice_level = int(item.get("spice_level", 1))
                obj.allergens = allergens
                obj.price = float(item["price"])
                obj.prep_minutes = int(item["prep_minutes"])
                obj.rating = float(item["rating"])
                d_updated += 1
            else:
                db.add(
                    Dish(
                        id=did,
                        restaurant_id=str(item["restaurant_id"]).strip(),
                        name=item["name"],
                        veg_type=item["veg_type"],
                        jain_friendly=bool(item.get("jain_friendly", False)),
                        spice_level=int(item.get("spice_level", 1)),
                        allergens=allergens,
                        price=float(item["price"]),
                        prep_minutes=int(item["prep_minutes"]),
                        rating=float(item["rating"]),
                    )
                )
                d_inserted += 1
        db.commit()
    finally:
        db.close()

    return {
        "restaurants_inserted": r_inserted,
        "restaurants_updated": r_updated,
        "dishes_inserted": d_inserted,
        "dishes_updated": d_updated,
    }


if __name__ == "__main__":
    summary = seed_dataset()
    print("Dataset seed complete:", json.dumps(summary, indent=2))
