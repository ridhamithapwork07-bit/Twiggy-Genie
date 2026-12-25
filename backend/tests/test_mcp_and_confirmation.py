"""End-to-end tests for the official MCP Streamable HTTP server at /mcp."""

import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database import init_db
from app.main import asgi_app

EXPECTED_TOOLS = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}


def _mcp_rpc(client: TestClient, token: str | None, method: str, params: dict | None = None, req_id: int = 1):
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    payload = {"jsonrpc": "2.0", "id": req_id, "method": method}
    if params is not None:
        payload["params"] = params
    return client.post("/mcp", headers=headers, json=payload)


def _extract_tool_payload(resp_json: dict) -> dict:
    result = resp_json.get("result", {})
    if "structuredContent" in result and result["structuredContent"]:
        sc = result["structuredContent"]
        return sc.get("result", sc) if isinstance(sc, dict) and "result" in sc and len(sc) == 1 else sc
    content = result.get("content", [])
    if content and content[0].get("type") == "text":
        return json.loads(content[0]["text"])
    return result


def test_mcp_rejects_unauthenticated_and_bad_token(client):
    r1 = _mcp_rpc(client, None, "tools/list")
    assert r1.status_code == 401
    r2 = _mcp_rpc(client, "not-a-valid-token", "tools/list")
    assert r2.status_code == 401


def test_mcp_lists_exact_eight_tools(client):
    tok = client.post(
        "/api/eval/token",
        json={"diet": "nonveg", "allergens": [], "city": "Bengaluru", "budget": 600},
    ).json()["token"]

    init_resp = _mcp_rpc(
        client,
        tok,
        "initialize",
        {
            "protocolVersion": "2025-03-26",
            "capabilities": {},
            "clientInfo": {"name": "pytest-mcp", "version": "1.0"},
        },
        req_id=1,
    )
    assert init_resp.status_code == 200, init_resp.text

    list_resp = _mcp_rpc(client, tok, "tools/list", {}, req_id=2)
    assert list_resp.status_code == 200, list_resp.text
    tools = list_resp.json()["result"]["tools"]
    names = {t["name"] for t in tools}
    assert names == EXPECTED_TOOLS, f"Expected {EXPECTED_TOOLS}, got {names}"


def test_mcp_full_order_lifecycle_and_user_isolation(client):
    tok_a = client.post(
        "/api/eval/token",
        json={"diet": "nonveg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 1000},
    ).json()["token"]
    tok_b = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": [], "city": "Chennai", "budget": 500},
    ).json()["token"]

    # 1. search_restaurants
    sr = _mcp_rpc(client, tok_a, "tools/call", {"name": "search_restaurants", "arguments": {"city": "Bengaluru", "open_only": True}}, 1)
    assert sr.status_code == 200, sr.text
    sr_data = _extract_tool_payload(sr.json())
    assert sr_data["ok"] is True
    assert sr_data["count"] > 0

    # 2. get_menu on R001
    gm = _mcp_rpc(client, tok_a, "tools/call", {"name": "get_menu", "arguments": {"restaurant_id": "R001"}}, 2)
    gm_data = _extract_tool_payload(gm.json())
    assert gm_data["ok"] is True
    assert gm_data["dish_count"] == 25

    # 3. add_to_cart D0001
    atc = _mcp_rpc(client, tok_a, "tools/call", {"name": "add_to_cart", "arguments": {"dish_id": "D0001", "quantity": 1}}, 3)
    atc_data = _extract_tool_payload(atc.json())
    assert atc_data["ok"] is True
    assert atc_data["cart"]["item_count"] == 1

    # 4. view_cart (user B cart must be empty!)
    vc_b = _mcp_rpc(client, tok_b, "tools/call", {"name": "view_cart", "arguments": {}}, 4)
    assert _extract_tool_payload(vc_b.json())["cart"]["item_count"] == 0

    # 5. preview_order for user A
    pv = _mcp_rpc(client, tok_a, "tools/call", {"name": "preview_order", "arguments": {}}, 5)
    pv_data = _extract_tool_payload(pv.json())
    assert pv_data["ok"] is True
    conf_id = pv_data["preview"]["confirmation_id"]
    assert conf_id.startswith("cnf_")

    # User B cannot place user A's confirmation_id
    steal = _mcp_rpc(client, tok_b, "tools/call", {"name": "place_order", "arguments": {"confirmation_id": conf_id}}, 6)
    steal_data = _extract_tool_payload(steal.json())
    assert steal_data["ok"] is False
    assert steal_data["error_code"] == "FORBIDDEN_CONFIRMATION"

    # 6. place_order for user A
    po = _mcp_rpc(client, tok_a, "tools/call", {"name": "place_order", "arguments": {"confirmation_id": conf_id}}, 7)
    po_data = _extract_tool_payload(po.json())
    assert po_data["ok"] is True
    order_id = po_data["order"]["order_id"]
    assert po_data["order"]["status"] == "PLACED"

    # 7. track_order
    tr = _mcp_rpc(client, tok_a, "tools/call", {"name": "track_order", "arguments": {"order_id": order_id}}, 8)
    assert _extract_tool_payload(tr.json())["ok"] is True

    # 8. cancel_order
    co = _mcp_rpc(client, tok_a, "tools/call", {"name": "cancel_order", "arguments": {"order_id": order_id, "reason": "mcp test"}}, 9)
    co_data = _extract_tool_payload(co.json())
    assert co_data["ok"] is True
    assert co_data["order"]["status"] == "CANCELLED"
