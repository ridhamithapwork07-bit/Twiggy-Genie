import asyncio
import json
from typing import AsyncGenerator, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import SessionLocal, get_db
from ..models import User
from ..schemas import CancelOrderRequest, PlaceOrderRequest
from ..security import get_current_user, resolve_user_from_token
from ..services import commerce

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.get("")
def list_user_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"orders": commerce.list_orders(db, current_user)}


@router.post("/preview")
def preview_user_order(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.preview_order(db, current_user)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.post("/place")
def place_user_order(
    payload: PlaceOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.place_order(
            db=db,
            user=current_user,
            confirmation_id=payload.confirmation_id,
            confirm_high_value=payload.confirm_high_value,
        )
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.get("/{order_id}")
def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.track_order(db, current_user, order_id)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.post("/{order_id}/cancel")
def cancel_user_order(
    order_id: str,
    payload: CancelOrderRequest = CancelOrderRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return commerce.cancel_order(db, current_user, order_id, reason=payload.reason)
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail={"code": exc.code, "message": exc.message})


@router.get("/{order_id}/stream")
async def stream_order_status(
    order_id: str,
    token: Optional[str] = Query(default=None, description="Bearer JWT for EventSource clients"),
):
    """Server-Sent Events stream for real-time order status updates."""
    db_check = SessionLocal()
    try:
        user = resolve_user_from_token(token, db_check)
        # Validate ownership upfront
        commerce.track_order(db_check, user, order_id)
        user_id = user.id
    except commerce.CommerceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    finally:
        db_check.close()

    async def event_generator() -> AsyncGenerator[str, None]:
        last_status = None
        for _ in range(120):
            db = SessionLocal()
            try:
                user_obj = db.query(User).filter(User.id == user_id).first()
                if not user_obj:
                    break
                data = commerce.track_order(db, user_obj, order_id)
            except commerce.CommerceError as exc:
                yield f"event: error\ndata: {json.dumps({'message': exc.message})}\n\n"
                break
            finally:
                db.close()

            if data["status"] != last_status:
                last_status = data["status"]
                yield f"event: status\ndata: {json.dumps(data)}\n\n"

            if data["status"] in ("DELIVERED", "CANCELLED"):
                yield f"event: done\ndata: {json.dumps(data)}\n\n"
                break

            await asyncio.sleep(3)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
