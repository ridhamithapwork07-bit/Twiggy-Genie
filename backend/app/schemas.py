from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field

DietType = Literal["veg", "nonveg", "jain", "eggetarian"]
OrderStatus = Literal[
    "PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"
]


# --- Auth & Profile ---

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    city: str = Field(default="Bengaluru", max_length=80)
    diet: DietType = "veg"
    allergens: List[str] = Field(default_factory=list)
    default_budget: float = Field(default=500.0, gt=0, le=50000)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    address: Optional[str] = Field(default=None, max_length=255)
    city: Optional[str] = Field(default=None, max_length=80)
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)
    diet: Optional[DietType] = None
    allergens: Optional[List[str]] = None
    default_budget: Optional[float] = Field(default=None, gt=0, le=50000)
    onboarding_completed: Optional[bool] = None


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    address: str
    city: str
    lat: Optional[float] = None
    lng: Optional[float] = None
    diet: str
    allergens: List[str]
    default_budget: float
    onboarding_completed: bool


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: str
    is_eval_user: bool = False
    created_at: datetime
    profile: Optional[UserProfileResponse] = None


class AuthResponse(BaseModel):
    token: str
    token_type: str = "bearer"
    user: UserResponse


# --- Eval Token ---

class EvalTokenRequest(BaseModel):
    diet: DietType = "veg"
    allergens: List[str] = Field(default_factory=list)
    city: str = Field(default="Bengaluru", max_length=80)
    budget: float = Field(default=500.0, gt=0, le=50000)


class EvalTokenResponse(BaseModel):
    token: str


# --- Restaurants & Dishes ---

class DishOut(BaseModel):
    id: str
    restaurant_id: str
    restaurant_name: Optional[str] = None
    name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: List[str]
    price: float
    prep_minutes: int
    rating: float
    eta_minutes: Optional[int] = None
    compatible_with_profile: bool = True
    restriction_reason: Optional[str] = None


class RestaurantOut(BaseModel):
    id: str
    name: str
    city: str
    cuisine: str
    description: str
    lat: float
    lng: float
    rating: float
    open_hours: str
    is_open: bool
    price_band: int
    eta_minutes: int
    distance_km: float
    veg_dish_count: int = 0
    jain_dish_count: int = 0
    min_price: Optional[float] = None
    avg_price: Optional[float] = None
    safety_flagged: bool = False


class RestaurantDetailOut(RestaurantOut):
    dishes: List[DishOut] = Field(default_factory=list)


# --- Cart ---

class AddToCartRequest(BaseModel):
    dish_id: str = Field(..., min_length=1, max_length=20)
    quantity: int = Field(default=1, ge=1, le=50)
    notes: str = Field(default="", max_length=255)
    replace_restaurant: bool = Field(
        default=False,
        description="If true and cart has items from another restaurant, clear and add new item.",
    )


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(..., ge=0, le=50)


class CartItemOut(BaseModel):
    cart_item_id: str
    dish_id: str
    name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: List[str]
    quantity: int
    unit_price: float
    line_total: float
    prep_minutes: int


class CartOut(BaseModel):
    cart_id: Optional[str] = None
    restaurant_id: Optional[str] = None
    restaurant_name: Optional[str] = None
    restaurant_is_open: Optional[bool] = None
    item_count: int = 0
    items: List[CartItemOut] = Field(default_factory=list)
    subtotal: float = 0.0
    delivery_fee: float = 0.0
    platform_fee: float = 0.0
    tax: float = 0.0
    total: float = 0.0
    eta_minutes: int = 0
    requires_high_value_ack: bool = False


# --- Orders ---

class OrderPreviewOut(BaseModel):
    confirmation_id: str
    expires_at: str
    restaurant_id: str
    restaurant_name: str
    delivery_address: str
    items: List[CartItemOut]
    subtotal: float
    delivery_fee: float
    platform_fee: float
    tax: float
    total: float
    eta_minutes: int
    requires_high_value_ack: bool
    diet_verified: bool = True
    allergens_verified: bool = True
    message: str


class PlaceOrderRequest(BaseModel):
    confirmation_id: str = Field(..., min_length=4, max_length=80)
    confirm_high_value: bool = Field(default=False)


class CancelOrderRequest(BaseModel):
    reason: str = Field(default="Cancelled by user", max_length=255)


class OrderItemOut(BaseModel):
    dish_id: str
    dish_name: str
    veg_type: str
    spice_level: int
    quantity: int
    unit_price: float
    line_total: float


class OrderOut(BaseModel):
    order_id: str
    restaurant_id: str
    restaurant_name: str
    status: str
    subtotal: float
    delivery_fee: float
    platform_fee: float
    tax: float
    total: float
    eta_minutes: int
    delivery_address: str
    city: str
    cancellation_reason: Optional[str] = None
    placed_at: str
    updated_at: str
    delivered_at: Optional[str] = None
    stage_index: int
    stages: List[str]
    items: List[OrderItemOut]


# --- Chat ---

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[str] = None
    confirm_high_value: bool = False


class ToolTraceEntry(BaseModel):
    tool: str
    arguments: Dict[str, Any] = Field(default_factory=dict)
    status: str  # ok, error, blocked
    summary: str
    latency_ms: int = 0


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    reply: str
    tool_trace: List[ToolTraceEntry] = Field(default_factory=list)
    restaurants: List[Dict[str, Any]] = Field(default_factory=list)
    dishes: List[Dict[str, Any]] = Field(default_factory=list)
    cart: Optional[Dict[str, Any]] = None
    preview: Optional[Dict[str, Any]] = None
    order: Optional[Dict[str, Any]] = None
    mode: str = "gemini"  # gemini or fallback
