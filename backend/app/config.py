import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")


class Settings:
    PROJECT_NAME: str = "Twiggy Genie"
    VERSION: str = "1.0.0"

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(BASE_DIR / 'twiggy_genie.db').as_posix()}",
    )

    JWT_SECRET_KEY: str = os.getenv(
        "JWT_SECRET_KEY",
        "twiggy-genie-dev-secret-change-in-production-min-32-chars",
    )
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

    CORS_ORIGINS: list[str] = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,https://acciofood.netlify.app,https://acciofoodgenie.netlify.app",
        ).split(",")
        if origin.strip()
    ]

    CONFIRMATION_TTL_MINUTES: int = int(os.getenv("CONFIRMATION_TTL_MINUTES", "10"))
    HIGH_VALUE_THRESHOLD: float = float(os.getenv("HIGH_VALUE_THRESHOLD", "2000"))

    DELIVERY_FEE: float = float(os.getenv("DELIVERY_FEE", "29"))
    PLATFORM_FEE: float = float(os.getenv("PLATFORM_FEE", "5"))
    GST_RATE: float = float(os.getenv("GST_RATE", "0.05"))

    # Order lifecycle simulator interval (seconds per stage transition)
    ORDER_STAGE_SECONDS: int = int(os.getenv("ORDER_STAGE_SECONDS", "25"))

    DATASET_DIR: Path = Path(
        os.getenv("DATASET_DIR", str(ROOT_DIR / "data" / "extracted" / "twiggy_genie_v1"))
    )
    DATASET_URL: str = os.getenv(
        "DATASET_URL",
        "https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip",
    )

    MCP_PUBLIC_URL: str = os.getenv("MCP_PUBLIC_URL", "http://127.0.0.1:8000/mcp")


def normalize_database_url(raw_url: str) -> str:
    """Normalize Render/Heroku PostgreSQL URLs to explicitly use psycopg2."""
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg2://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


settings = Settings()
settings.DATABASE_URL = normalize_database_url(settings.DATABASE_URL)
