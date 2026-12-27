from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import SessionLocal, init_db
from .mcp_server import mcp_asgi_app, mcp_server
from .models import Dish, Restaurant
from .routers import auth, cart, chat, eval_token, offers, orders, restaurants


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    # Auto-seed only if restaurants table is empty (useful for fresh Render deployments)
    db = SessionLocal()
    try:
        count = db.query(Restaurant).count()
    finally:
        db.close()

    if count == 0:
        try:
            import sys
            from pathlib import Path
            scripts_dir = Path(__file__).resolve().parent.parent / "scripts"
            sys.path.insert(0, str(scripts_dir))
            from seed import seed_dataset
            seed_dataset()
        except Exception as exc:
            print(f"[startup] Dataset auto-seed skipped: {exc}")

    # Run MCP Streamable HTTP session manager inside FastAPI lifespan
    async with mcp_server.session_manager.run():
        yield


app = FastAPI(
    title="Twiggy Genie API",
    description="AI-Powered Food Ordering Platform Using MCP (India AI Open Round 2)",
    version=settings.VERSION,
    lifespan=lifespan,
)

_wildcard_cors = "*" in settings.CORS_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[] if _wildcard_cors else settings.CORS_ORIGINS,
    allow_origin_regex=".*" if _wildcard_cors else None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register REST routers
app.include_router(auth.router)
app.include_router(eval_token.router)
app.include_router(restaurants.router)
app.include_router(offers.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(chat.router)


@app.get("/health", tags=["Health"])
@app.get("/api/health", tags=["Health"])
def health():
    db = SessionLocal()
    try:
        rest_count = db.query(Restaurant).count()
        dish_count = db.query(Dish).count()
    finally:
        db.close()
    return {
        "status": "ok",
        "service": "twiggy-genie",
        "version": settings.VERSION,
        "database": "connected",
        "restaurants": rest_count,
        "dishes": dish_count,
        "mcp_endpoint": "/mcp",
        "gemini_configured": bool(settings.GEMINI_API_KEY),
    }


@app.get("/", tags=["Health"])
def root():
    return {
        "name": "Twiggy Genie API",
        "docs": "/docs",
        "health": "/api/health",
        "mcp": "/mcp",
        "eval_token": "/api/eval/token",
    }


# Mount MCP Streamable HTTP ASGI app at /mcp without trailing-slash redirect
# By placing a Starlette Mount at "/" for exact path matching via middleware wrapper:
class RootWithMCPDispatch:
    """Route /mcp and /mcp/ directly to the authenticated MCP Streamable HTTP app."""

    def __init__(self, fastapi_app, mcp_app):
        self.fastapi_app = fastapi_app
        self.mcp_app = mcp_app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope.get("path") in ("/mcp", "/mcp/"):
            await self.mcp_app(scope, receive, send)
            return
        await self.fastapi_app(scope, receive, send)


# ASGI entrypoint for uvicorn: app.main:asgi_app (also works with app.main:app for OpenAPI)
asgi_app = RootWithMCPDispatch(app, mcp_asgi_app)
