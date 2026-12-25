import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id(prefix: str = "") -> str:
    raw = uuid.uuid4().hex
    return f"{prefix}{raw[:16]}" if prefix else raw


class User(Base):
    __tablename__ = "users"

    id = Column(String(40), primary_key=True, default=lambda: new_id("usr_"))
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=False)
    is_eval_user = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship(
        "UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    cart = relationship(
        "Cart", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    confirmations = relationship(
        "OrderConfirmation", back_populates="user", cascade="all, delete-orphan"
    )
    conversations = relationship(
        "Conversation", back_populates="user", cascade="all, delete-orphan"
    )


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(String(40), primary_key=True, default=lambda: new_id("prf_"))
    user_id = Column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    address = Column(String(255), default="", nullable=False)
    city = Column(String(80), default="Bengaluru", nullable=False, index=True)
    lat = Column(Float, nullable=True)
    lng = Column(Float, nullable=True)
    diet = Column(String(20), default="veg", nullable=False)
    allergens = Column(JSON, default=list, nullable=False)
    default_budget = Column(Float, default=500.0, nullable=False)
    onboarding_completed = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("diet IN ('veg', 'nonveg', 'jain', 'eggetarian')", name="ck_profile_diet"),
    )

    user = relationship("User", back_populates="profile")


class Restaurant(Base):
    __tablename__ = "restaurants"

    id = Column(String(20), primary_key=True)  # R001..R120 preserved verbatim
    name = Column(String(160), nullable=False, index=True)
    city = Column(String(80), nullable=False, index=True)
    cuisine = Column(String(80), nullable=False, index=True)
    description = Column(Text, default="", nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    rating = Column(Float, nullable=False, index=True)
    open_hours = Column(String(40), nullable=False)
    is_open = Column(Boolean, default=True, nullable=False, index=True)
    price_band = Column(Integer, default=2, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    dishes = relationship("Dish", back_populates="restaurant", cascade="all, delete-orphan")


class Dish(Base):
    __tablename__ = "dishes"

    id = Column(String(20), primary_key=True)  # D0001..D3000 preserved verbatim
    restaurant_id = Column(
        String(20), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name = Column(String(160), nullable=False, index=True)
    veg_type = Column(String(20), nullable=False, index=True)  # veg, egg, nonveg
    jain_friendly = Column(Boolean, default=False, nullable=False, index=True)
    spice_level = Column(Integer, default=1, nullable=False, index=True)  # 0..5
    allergens = Column(JSON, default=list, nullable=False)
    price = Column(Float, nullable=False, index=True)
    prep_minutes = Column(Integer, nullable=False)
    rating = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("veg_type IN ('veg', 'egg', 'nonveg')", name="ck_dish_veg_type"),
        Index("ix_dish_rest_price", "restaurant_id", "price"),
    )

    restaurant = relationship("Restaurant", back_populates="dishes")


class Cart(Base):
    __tablename__ = "carts"

    id = Column(String(40), primary_key=True, default=lambda: new_id("crt_"))
    user_id = Column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    restaurant_id = Column(
        String(20), ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True
    )
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="cart")
    restaurant = relationship("Restaurant")
    items = relationship(
        "CartItem", back_populates="cart", cascade="all, delete-orphan", order_by="CartItem.created_at"
    )


class CartItem(Base):
    __tablename__ = "cart_items"

    id = Column(String(40), primary_key=True, default=lambda: new_id("ci_"))
    cart_id = Column(
        String(40), ForeignKey("carts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    dish_id = Column(
        String(20), ForeignKey("dishes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    quantity = Column(Integer, nullable=False, default=1)
    unit_price = Column(Float, nullable=False)
    notes = Column(String(255), default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("cart_id", "dish_id", name="uq_cart_dish"),
        CheckConstraint("quantity > 0", name="ck_cart_item_qty_positive"),
    )

    cart = relationship("Cart", back_populates="items")
    dish = relationship("Dish")


class OrderConfirmation(Base):
    __tablename__ = "order_confirmations"

    id = Column(String(64), primary_key=True, default=lambda: new_id("cnf_"))
    user_id = Column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    restaurant_id = Column(String(20), ForeignKey("restaurants.id"), nullable=False)
    cart_hash = Column(String(64), nullable=False)
    items_snapshot = Column(JSON, nullable=False)
    subtotal = Column(Float, nullable=False)
    delivery_fee = Column(Float, nullable=False)
    platform_fee = Column(Float, nullable=False)
    tax = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    eta_minutes = Column(Integer, nullable=False)
    delivery_address = Column(String(255), default="", nullable=False)
    requires_high_value_ack = Column(Boolean, default=False, nullable=False)
    is_used = Column(Boolean, default=False, nullable=False, index=True)
    used_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="confirmations")
    restaurant = relationship("Restaurant")


class Order(Base):
    __tablename__ = "orders"

    id = Column(String(40), primary_key=True, default=lambda: new_id("ORD-").upper())
    user_id = Column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    restaurant_id = Column(String(20), ForeignKey("restaurants.id"), nullable=False)
    confirmation_id = Column(String(64), unique=True, nullable=False, index=True)
    status = Column(String(30), default="PLACED", nullable=False, index=True)
    subtotal = Column(Float, nullable=False)
    delivery_fee = Column(Float, nullable=False)
    platform_fee = Column(Float, nullable=False)
    tax = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    eta_minutes = Column(Integer, nullable=False)
    delivery_address = Column(String(255), default="", nullable=False)
    city = Column(String(80), default="", nullable=False)
    cancellation_reason = Column(String(255), nullable=True)
    placed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    delivered_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint(
            "status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')",
            name="ck_order_status",
        ),
    )

    user = relationship("User", back_populates="orders")
    restaurant = relationship("Restaurant")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(String(40), primary_key=True, default=lambda: new_id("oi_"))
    order_id = Column(
        String(40), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    dish_id = Column(String(20), nullable=False)
    dish_name = Column(String(160), nullable=False)
    veg_type = Column(String(20), nullable=False)
    spice_level = Column(Integer, default=1, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    line_total = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(String(40), primary_key=True, default=lambda: new_id("cnv_"))
    user_id = Column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title = Column(String(160), default="New Order Chat", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="conversations")
    messages = relationship(
        "Message",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.created_at",
    )


class Message(Base):
    __tablename__ = "messages"

    id = Column(String(40), primary_key=True, default=lambda: new_id("msg_"))
    conversation_id = Column(
        String(40), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role = Column(String(20), nullable=False)  # user, assistant, tool
    content = Column(Text, default="", nullable=False)
    tool_trace = Column(JSON, default=list, nullable=False)
    ui_payload = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    conversation = relationship("Conversation", back_populates="messages")
