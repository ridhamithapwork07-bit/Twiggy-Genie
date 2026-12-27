# Twiggy Genie — AI-Powered Food Ordering Platform Using MCP

Built for **India AI Open – Round 2 (AI Engineer Build Competition)**.

Twiggy Genie is a full-stack, security-hardened food ordering platform that pairs a modern React frontend, FastAPI + SQLAlchemy backend, PostgreSQL database, Gemini AI agent, and an authenticated remote **Streamable HTTP MCP server** at `/mcp`.

---

## Key Features

- **Real Dataset**: Official v1 dataset seeded idempotently with **120 restaurants** (`R001`–`R120`) and **3,000 dishes** (`D0001`–`D3000`) across 6 cities.
- **Remote MCP Server (`/mcp`)**: Official Python MCP SDK v2 (`MCPServer`) with Bearer JWT auth and **exact 8 typed tools**:
  1. `search_restaurants`
  2. `get_menu`
  3. `add_to_cart`
  4. `view_cart`
  5. `preview_order`
  6. `place_order`
  7. `track_order`
  8. `cancel_order`
- **Code-Level Guardrails**:
  - Strict vegetarian, Jain, eggetarian, and non-veg checks on add-to-cart and order placement.
  - Allergen normalization & blocking (`peanuts` → `peanut`, `milk` → `dairy`, `prawns` → `shellfish`, etc.).
  - Closed restaurants rejected from accepting orders.
  - High-value (>₹2,000) orders require explicit second confirmation (`confirm_high_value=true`).
  - Single-use, expiring, cart-hash-bound confirmation records in PostgreSQL.
  - Prompt-injection sanitization on untrusted restaurant descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`).
  - Strict per-user data isolation (never trusts client-supplied `user_id`).
- **Genie AI Chat UI**: Streaming SSE responses, collapsible MCP tool-call trace, dish/restaurant recommendation cards, live cart drawer, explicit confirmation button, multi-turn history, and browser voice input.
- **Live Order Tracking**: Time-based order lifecycle simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) streamed via SSE.
- **Full 14-Page Responsive UI**: Landing, Sign-up, Login, Onboarding, Dashboard, Genie AI Chat, Restaurant Discovery, Restaurant Detail & Menu, Cart, Order Confirmation, Live Order Tracking, Order History, Profile & Preferences, Settings & MCP Connection.

---

## Architecture & Tech Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Axios, React Router
- **Backend**: Python 3.12+/3.14, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt
- **Database**: PostgreSQL (SQLite auto-fallback only when `DATABASE_URL` is unset locally)
- **AI**: Gemini API (`gemini-2.0-flash`) with function calling + local deterministic MCP fallback when `GEMINI_API_KEY` is unset
- **MCP**: Official Python MCP SDK v2 (`mcp>=2.0.0`), stateless Streamable HTTP at `/mcp`

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full diagram and data model.

---

## Local Setup

### 1. Backend

```powershell
cd backend
pip install -r requirements.txt
```

Copy `.env.example` to `.env` at the project root and set:
- `DATABASE_URL` (PostgreSQL URL; omit locally to use SQLite `backend/twiggy_genie.db`)
- `JWT_SECRET_KEY`
- `GEMINI_API_KEY` (optional for local fallback, required for live Gemini calls)

Download (if needed) and seed the official dataset (idempotent — safe to re-run):

```powershell
python backend/scripts/download_dataset.py
python backend/scripts/seed.py
```

Start the FastAPI + MCP server (**note**: use `app.main:asgi_app` so `/mcp` dispatches directly without trailing-slash redirects):

```powershell
cd backend
uvicorn app.main:asgi_app --reload --port 8000
```

- Swagger API Docs: http://127.0.0.1:8000/docs
- Health Check: http://127.0.0.1:8000/api/health
- MCP Endpoint: http://127.0.0.1:8000/mcp

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

---

## Competition Eval Token Endpoint

```bash
curl -X POST http://127.0.0.1:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Chennai","budget":500}'
```

Response:

```json
{
  "token": "<signed_jwt_bearer_token>"
}
```

Supported diets: `veg`, `jain`, `eggetarian`, `nonveg`.

---

## Connecting MCP Inspector

1. Start the backend (`uvicorn app.main:asgi_app --port 8000`).
2. Obtain a Bearer token from `/api/eval/token` or copy your session token from the **Settings** page in the UI.
3. Launch MCP Inspector:
   ```bash
   npx @modelcontextprotocol/inspector
   ```
4. Configure:
   - **Transport**: `Streamable HTTP`
   - **URL**: `http://127.0.0.1:8000/mcp` (or your deployed Render URL + `/mcp`)
   - **Header**: `Authorization: Bearer <your_token>`
5. Click **Connect** → **List Tools** to verify all 8 tools.

---

## Running Tests & Evaluation

### Automated Tests (REST, Guardrails, MCP, Cross-User Isolation)

```powershell
python -m pytest backend/tests -v
```

Latest actual result: **12 / 12 passed** (covering dataset integrity, auth, `R001`/`D0001` IDs, veg/jain/allergen/closed guardrails, invalid/expired/reused/modified/high-value confirmation checks, prompt injection defense, cross-user isolation, and all 8 MCP tools over Streamable HTTP).

### Evaluation Harness (30 of 40 Official Intents)

```powershell
python backend/eval/run_eval.py
```

Writes machine-readable JSON output to `backend/eval/eval_report.json`.

#### Actual Evaluation Results (latest run)

- **Engine Mode**: `fallback` (run locally without `GEMINI_API_KEY`; set `GEMINI_API_KEY` and re-run to measure live Gemini latency and token cost)
- **Intents Evaluated**: 30
- **Task Success Rate**: **30 / 30 (100.0%)**
- **Constraint Violations**: **0**
- **Average Tool Calls**: **5.5**
- **Average Latency**: **38.7 ms**
- **Estimated AI API Cost**: **\$0.000000** (local fallback mode)

---

## Deployment

### 1. Backend + MCP + PostgreSQL (Render)

1. Push this repository to GitHub (never commit `.env`).
2. In Render, go to **New → Blueprint** and select this repository (`render.yaml`).
   - Uses `backend/Dockerfile` with repo root as Docker context so `data/extracted/twiggy_genie_v1` is bundled and auto-seeded on first boot.
   - Provisions a managed PostgreSQL database (`DATABASE_URL`) and generates `JWT_SECRET_KEY`.
   - Health check path: `/health` (also aliased at `/api/health`).
3. Set optional/required environment variables on the Render web service:
   - `CORS_ORIGINS`: your exact Netlify site URL (e.g. `https://your-site.netlify.app`, no trailing slash; comma-separate multiple origins).
   - `GEMINI_API_KEY`: your Gemini API key (optional; without it, Genie uses its local deterministic MCP fallback).
4. Start command (automatically used by Dockerfile):
   ```sh
   cd backend && uvicorn app.main:asgi_app --host 0.0.0.0 --port ${PORT:-8000}
   ```
5. Verify your deployed backend responds at `https://<your-backend>.onrender.com/health` with `"status": "ok"`, `"database": "connected"`, `"restaurants": 120`, `"dishes": 3000`.

### 2. Frontend (Netlify)

1. In Netlify, go to **Add new site → Import an existing project** and select this repository (`main` branch).
2. Netlify reads `netlify.toml` automatically:
   - **Base directory:** `frontend`
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Node version:** `20`
   - SPA fallback redirect (`/* /index.html 200`) is provided by `frontend/public/_redirects` (copied into `dist/_redirects`).
3. Add environment variable in **Site configuration → Environment variables**:
   - **Key:** `VITE_API_BASE_URL`
   - **Value:** `https://<your-render-backend-url>` *(no trailing slash, no `/api`)*
   - *(Never put `GEMINI_API_KEY`, `JWT_SECRET_KEY`, or `DATABASE_URL` in Netlify.)*
4. Click **Deploys → Trigger deploy → Clear cache and deploy site**.
5. After Netlify assigns your site URL, copy it into `CORS_ORIGINS` on Render and redeploy/restart Render if needed.

### Preserved Competition Endpoints & MCP Tools

- `POST /api/eval/token`
- Streamable HTTP MCP endpoint: `/mcp` (Bearer JWT required)
- Exact 8 MCP tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`
