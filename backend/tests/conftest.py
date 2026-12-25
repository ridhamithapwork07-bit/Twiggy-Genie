import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database import init_db
from app.main import asgi_app


@pytest.fixture(scope="session")
def client():
    init_db()
    with TestClient(asgi_app) as c:
        yield c
