from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Cart, User, UserProfile
from ..schemas import (
    AuthResponse,
    UserLoginRequest,
    UserProfileResponse,
    UserProfileUpdate,
    UserRegisterRequest,
    UserResponse,
)
from ..security import create_access_token, get_current_user, hash_password, verify_password
from ..services.commerce import CITY_COORDS, get_user_profile
from ..services.guardrails import normalize_allergens, normalize_diet

router = APIRouter(prefix="/api", tags=["Auth & Profile"])


@router.post("/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    city = payload.city.strip() or "Bengaluru"
    coords = CITY_COORDS.get(city.lower(), (12.9716, 77.5946))
    diet = normalize_diet(payload.diet)
    allergens = normalize_allergens(payload.allergens)

    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        is_eval_user=False,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(
        user_id=user.id,
        address=f"Central {city}, India",
        city=city,
        lat=coords[0],
        lng=coords[1],
        diet=diet,
        allergens=allergens,
        default_budget=payload.default_budget,
        onboarding_completed=False,
    )
    db.add(profile)
    db.add(Cart(user_id=user.id))
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, is_eval=False)
    return AuthResponse(token=token, user=UserResponse.model_validate(user))


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    get_user_profile(db, user)
    token = create_access_token(user.id, user.email, is_eval=user.is_eval_user)
    return AuthResponse(token=token, user=UserResponse.model_validate(user))


@router.post("/auth/logout")
def logout():
    # Stateless JWT logout; client clears token
    return {"status": "ok", "message": "Logged out successfully."}


@router.get("/auth/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_user_profile(db, current_user)
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.get("/profile", response_model=UserProfileResponse)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = get_user_profile(db, current_user)
    return UserProfileResponse.model_validate(profile)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = get_user_profile(db, current_user)

    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.address is not None:
        profile.address = payload.address.strip()
    if payload.city is not None:
        city = payload.city.strip()
        profile.city = city
        coords = CITY_COORDS.get(city.lower())
        if payload.lat is not None and payload.lng is not None:
            profile.lat, profile.lng = float(payload.lat), float(payload.lng)
        elif coords:
            profile.lat, profile.lng = coords
    elif payload.lat is not None and payload.lng is not None:
        profile.lat, profile.lng = float(payload.lat), float(payload.lng)
    if payload.diet is not None:
        profile.diet = normalize_diet(payload.diet)
    if payload.allergens is not None:
        profile.allergens = normalize_allergens(payload.allergens)
    if payload.default_budget is not None:
        profile.default_budget = float(payload.default_budget)
    if payload.onboarding_completed is not None:
        profile.onboarding_completed = payload.onboarding_completed

    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)
