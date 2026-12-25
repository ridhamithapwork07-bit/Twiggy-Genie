import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Cart, User, UserProfile
from ..schemas import EvalTokenRequest, EvalTokenResponse
from ..security import create_access_token, hash_password
from ..services.commerce import CITY_COORDS
from ..services.guardrails import normalize_allergens, normalize_diet

router = APIRouter(prefix="/api/eval", tags=["Evaluation"])


@router.post("/token", response_model=EvalTokenResponse)
def create_eval_token(payload: EvalTokenRequest, db: Session = Depends(get_db)):
    """Competition M4/M6 evaluation token endpoint.

    Creates a fresh isolated test user with the supplied dietary profile,
    allergens, city, and budget, and returns a valid Bearer JWT.
    """
    try:
        diet = normalize_diet(payload.diet)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    allergens = normalize_allergens(payload.allergens)
    city = payload.city.strip() or "Bengaluru"
    coords = CITY_COORDS.get(city.lower(), (12.9716, 77.5946))

    short = uuid.uuid4().hex[:12]
    email = f"eval-{short}@twiggy-eval.local"
    user = User(
        name=f"Eval User {short}",
        email=email,
        password_hash=hash_password(uuid.uuid4().hex),
        is_eval_user=True,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(
        user_id=user.id,
        address=f"Test Area, {city}",
        city=city,
        lat=coords[0],
        lng=coords[1],
        diet=diet,
        allergens=allergens,
        default_budget=float(payload.budget),
        onboarding_completed=True,
    )
    db.add(profile)
    db.add(Cart(user_id=user.id))
    db.commit()

    token = create_access_token(user.id, user.email, is_eval=True)
    return EvalTokenResponse(token=token)
