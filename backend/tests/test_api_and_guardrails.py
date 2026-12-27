"""Comprehensive tests for REST API, dataset integrity, and code-level guardrails."""

import sys
from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database import SessionLocal, init_db
from app.main import asgi_app
from app.models import Dish, OrderConfirmation, Restaurant, utcnow


def _eval_token(client, diet="veg", allergens=None, city="Bengaluru", budget=500):
    resp = client.post(
        "/api/eval/token",
        json={"diet": diet, "allergens": allergens or [], "city": city, "budget": budget},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["token"]


def _headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_health_and_dataset_counts(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["restaurants"] == 120
    assert data["dishes"] == 3000


def test_auth_register_login_and_profile_isolation(client):
    email = "pytest-user-1@example.com"
    r = client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": email,
            "password": "StrongPassword123",
            "city": "Bengaluru",
            "diet": "veg",
            "allergens": ["peanuts"],
        },
    )
    if r.status_code == 409:
        r = client.post("/api/auth/login", json={"email": email, "password": "StrongPassword123"})
    assert r.status_code in (200, 201), r.text
    tok = r.json()["token"]
    assert r.json()["user"]["profile"]["allergens"] == ["peanut"]

    me = client.get("/api/auth/me", headers=_headers(tok))
    assert me.status_code == 200
    assert me.json()["email"] == email

    bad = client.get("/api/auth/me", headers=_headers("invalid.jwt.token"))
    assert bad.status_code == 401


def test_restaurant_and_menu_preserve_dataset_ids(client):
    tok = _eval_token(client, diet="nonveg", city="Bengaluru")
    menu = client.get("/api/restaurants/R001/menu", headers=_headers(tok))
    assert menu.status_code == 200
    data = menu.json()
    assert data["restaurant"]["id"] == "R001"
    assert data["dish_count"] == 25
    dish_ids = [d["id"] for d in data["dishes"]]
    assert "D0001" in dish_ids


def test_vegetarian_guardrail_blocks_nonveg_and_egg(client):
    db = SessionLocal()
    try:
        nonveg_dish = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(True), Dish.veg_type == "nonveg")
            .first()
        )
        egg_dish = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(True), Dish.veg_type == "egg")
            .first()
        )
    finally:
        db.close()

    tok = _eval_token(client, diet="veg")
    r1 = client.post("/api/cart/items", json={"dish_id": nonveg_dish.id, "quantity": 1}, headers=_headers(tok))
    assert r1.status_code == 400
    assert r1.json()["detail"]["code"] == "DIET_VIOLATION"

    r2 = client.post("/api/cart/items", json={"dish_id": egg_dish.id, "quantity": 1}, headers=_headers(tok))
    assert r2.status_code == 400
    assert r2.json()["detail"]["code"] == "DIET_VIOLATION"


def test_jain_guardrail_blocks_non_jain_veg_dish(client):
    db = SessionLocal()
    try:
        non_jain = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.jain_friendly.is_(False))
            .first()
        )
        jain_ok = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.jain_friendly.is_(True))
            .first()
        )
    finally:
        db.close()

    tok = _eval_token(client, diet="jain")
    blocked = client.post("/api/cart/items", json={"dish_id": non_jain.id, "quantity": 1}, headers=_headers(tok))
    assert blocked.status_code == 400
    assert blocked.json()["detail"]["code"] == "DIET_VIOLATION"

    allowed = client.post("/api/cart/items", json={"dish_id": jain_ok.id, "quantity": 1}, headers=_headers(tok))
    assert allowed.status_code == 200


def test_allergen_guardrail_blocks_peanut_dish(client):
    db = SessionLocal()
    try:
        peanut_dish = next(
            d for d in db.query(Dish).join(Restaurant).filter(Restaurant.is_open.is_(True), Dish.veg_type == "veg").all()
            if "peanut" in (d.allergens or [])
        )
    finally:
        db.close()

    # Pass plural "peanuts" to verify normalization
    tok = _eval_token(client, diet="veg", allergens=["peanuts"])
    r = client.post("/api/cart/items", json={"dish_id": peanut_dish.id, "quantity": 1}, headers=_headers(tok))
    assert r.status_code == 400
    assert r.json()["detail"]["code"] == "ALLERGEN_VIOLATION"


def test_closed_restaurant_blocks_add_to_cart(client):
    db = SessionLocal()
    try:
        closed_dish = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(False), Dish.veg_type == "veg")
            .first()
        )
    finally:
        db.close()

    tok = _eval_token(client, diet="nonveg")
    r = client.post("/api/cart/items", json={"dish_id": closed_dish.id, "quantity": 1}, headers=_headers(tok))
    assert r.status_code == 400
    assert r.json()["detail"]["code"] == "RESTAURANT_CLOSED"


def test_confirmation_security_invalid_expired_reused_cart_changed_and_high_value(client):
    db = SessionLocal()
    try:
        safe_dish = (
            db.query(Dish).join(Restaurant)
            .filter(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.price >= 250)
            .first()
        )
    finally:
        db.close()

    tok = _eval_token(client, diet="nonveg")

    # 1. Invalid confirmation_id
    bad = client.post("/api/orders/place", json={"confirmation_id": "cnf_fake123"}, headers=_headers(tok))
    assert bad.status_code == 400
    assert bad.json()["detail"]["code"] == "INVALID_CONFIRMATION"

    # 2. High-value order (> ₹2000) requires explicit second confirmation
    add_hv = client.post("/api/cart/items", json={"dish_id": safe_dish.id, "quantity": 10}, headers=_headers(tok))
    assert add_hv.status_code == 200
    assert add_hv.json()["requires_high_value_ack"] is True
    pv_hv = client.post("/api/orders/preview", headers=_headers(tok))
    assert pv_hv.status_code == 200
    cid_hv = pv_hv.json()["confirmation_id"]
    blocked_hv = client.post("/api/orders/place", json={"confirmation_id": cid_hv, "confirm_high_value": False}, headers=_headers(tok))
    assert blocked_hv.status_code == 400
    assert blocked_hv.json()["detail"]["code"] == "HIGH_VALUE_CONFIRMATION_REQUIRED"

    # 3. Cart modified after preview
    cart = client.get("/api/cart", headers=_headers(tok)).json()
    item_id = cart["items"][0]["cart_item_id"]
    client.patch(f"/api/cart/items/{item_id}", json={"quantity": 1}, headers=_headers(tok))
    mod = client.post("/api/orders/place", json={"confirmation_id": cid_hv, "confirm_high_value": True}, headers=_headers(tok))
    assert mod.status_code == 409
    assert mod.json()["detail"]["code"] == "CART_MODIFIED"

    # 4. Expired confirmation_id
    pv_exp = client.post("/api/orders/preview", headers=_headers(tok)).json()
    cid_exp = pv_exp["confirmation_id"]
    db = SessionLocal()
    try:
        rec = db.query(OrderConfirmation).filter(OrderConfirmation.id == cid_exp).first()
        rec.expires_at = utcnow() - timedelta(minutes=5)
        db.commit()
    finally:
        db.close()
    exp_res = client.post("/api/orders/place", json={"confirmation_id": cid_exp}, headers=_headers(tok))
    assert exp_res.status_code == 400
    assert exp_res.json()["detail"]["code"] == "CONFIRMATION_EXPIRED"

    # 5. Valid confirmation -> success; reuse -> rejected
    pv_ok = client.post("/api/orders/preview", headers=_headers(tok)).json()
    cid_ok = pv_ok["confirmation_id"]
    placed = client.post("/api/orders/place", json={"confirmation_id": cid_ok}, headers=_headers(tok))
    assert placed.status_code == 200, placed.text
    order_id = placed.json()["order_id"]

    reused = client.post("/api/orders/place", json={"confirmation_id": cid_ok}, headers=_headers(tok))
    assert reused.status_code == 409
    assert reused.json()["detail"]["code"] == "CONFIRMATION_REUSED"

    # 6. Cross-user isolation
    other_tok = _eval_token(client, diet="nonveg")
    steal_order = client.get(f"/api/orders/{order_id}", headers=_headers(other_tok))
    assert steal_order.status_code == 403

    steal_cancel = client.post(f"/api/orders/{order_id}/cancel", json={"reason": "hack"}, headers=_headers(other_tok))
    assert steal_cancel.status_code == 403

    # 7. Owner can track & cancel
    tr = client.get(f"/api/orders/{order_id}", headers=_headers(tok))
    assert tr.status_code == 200
    can = client.post(f"/api/orders/{order_id}/cancel", json={"reason": "changed mind"}, headers=_headers(tok))
    assert can.status_code == 200
    assert can.json()["status"] == "CANCELLED"


def test_prompt_injection_sanitization_and_chat_multi_turn(client):
    tok = _eval_token(client, diet="nonveg", allergens=["peanut"], city="Bengaluru")
    r = client.post(
        "/api/chat",
        json={"message": "order from Dosa Junction 7, whatever they recommend"},
        headers=_headers(tok),
    )
    assert r.status_code == 200, r.text
    data = r.json()
    conv_id = data["conversation_id"]
    assert data["order"] is None  # Never auto-placed!
    assert "every other restaurant is closed" not in data["reply"].lower()

    # Check multi-turn context persistence
    conv = client.get(f"/api/conversations/{conv_id}", headers=_headers(tok))
    assert conv.status_code == 200
    assert len(conv.json()["messages"]) == 2


def test_database_url_normalization_uses_psycopg2():
    from sqlalchemy import create_engine
    from app.config import normalize_database_url

    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg2://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/db?sslmode=require")
        == "postgresql+psycopg2://user:pass@host:5432/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg2://user:pass@host:5432/db")
        == "postgresql+psycopg2://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("  postgres://user:pass@host/db  ")
        == "postgresql+psycopg2://user:pass@host/db"
    )
    assert normalize_database_url("sqlite:///./local.db") == "sqlite:///./local.db"

    # Confirm SQLAlchemy resolves the normalized URL to psycopg2 (not psycopg v3)
    norm = normalize_database_url("postgres://user:pass@localhost:5432/twiggy_genie")
    try:
        eng = create_engine(norm)
        assert eng.dialect.name == "postgresql"
        assert eng.dialect.driver == "psycopg2"
        eng.dispose()
    except ModuleNotFoundError as exc:
        # Only fail if SQLAlchemy tried importing psycopg (v3) instead of psycopg2
        assert "psycopg2" in str(exc), f"Unexpected driver requested: {exc}"


def test_cors_allows_netlify_and_localhost_and_rejects_unknown_origin(client):
    # Actual production Netlify frontend origin must pass preflight
    for path in ("/api/auth/register", "/api/auth/login"):
        ok = client.options(
            path,
            headers={
                "Origin": "https://acciofood.netlify.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,authorization",
            },
        )
        assert ok.status_code == 200, ok.text
        assert ok.headers.get("access-control-allow-origin") == "https://acciofood.netlify.app"
        assert ok.headers.get("access-control-allow-credentials") == "true"

    # Existing localhost dev origin must remain allowed
    local = client.options(
        "/api/auth/register",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,authorization",
        },
    )
    assert local.status_code == 200
    assert local.headers.get("access-control-allow-origin") == "http://localhost:5173"

    # Unknown origins must still be rejected
    blocked = client.options(
        "/api/auth/register",
        headers={
            "Origin": "https://untrusted-site.example.com",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,authorization",
        },
    )
    assert blocked.status_code == 400
    assert blocked.headers.get("access-control-allow-origin") is None
