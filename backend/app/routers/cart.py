from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import AddToCartRequest, UpdateCartItemRequest
from ..security import get_current_user
from ..services import commerce

router = APIRouter(prefix="/api/cart", tags=["Cart"])


@router.get("")
def get_cart(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return commerce.view_cart(db, current_user)


@router.post("/items")
def add_item(
    payload: AddToCartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.add_to_cart(
            db=db,
            user=current_user,
            dish_id=payload.dish_id,
            quantity=payload.quantity,
            notes=payload.notes,
            replace_restaurant=payload.replace_restaurant,
        )
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.patch("/items/{cart_item_id}")
def update_item(
    cart_item_id: str,
    payload: UpdateCartItemRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.update_cart_item(db, current_user, cart_item_id, payload.quantity)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.delete("/items/{cart_item_id}")
def delete_item(
    cart_item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.update_cart_item(db, current_user, cart_item_id, 0)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.delete("")
def clear_user_cart(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return commerce.clear_cart(db, current_user)
