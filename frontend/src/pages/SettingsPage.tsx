import React, { useEffect, useState } from "react";
import { Check, Copy, Server, ShieldCheck, Terminal } from "lucide-react";
import { API_BASE, api, getStoredToken } from "../api/client";
import { useCart } from "../context/CartContext";

export const SettingsPage: React.FC = () => {
  const { notify } = useCart();
  const [health, setHealth] = useState<Record<string, any> | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [orderUpdates, setOrderUpdates] = useState(true);
  const [offerAlerts, setOfferAlerts] = useState(true);
  const [strictGuardrails, setStrictGuardrails] = useState(true);

  const token = getStoredToken() || "";
  const mcpUrl = `${API_BASE || window.location.origin}/mcp`;

  useEffect(() => {
    api
      .get("/api/health")
      .then((r) => setHealth(r.data))
      .catch(() => {});
  }, []);

  const copyText = (val: string, kind: "token" | "url") => {
    navigator.clipboard.writeText(val);
    notify(`Copied ${kind === "token" ? "Bearer token" : "MCP URL"}`, "success");
    if (kind === "token") {
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1800);
    } else {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-display font-extrabold text-navy">Account Settings</h1>
        <p className="text-sm text-muted mt-0.5">
          Manage notifications, safety guardrails, and external MCP integrations.
        </p>
      </div>

      {/* Notification Preferences */}
      <div className="card-surface p-6 sm:p-8 space-y-5">
        <h2 className="font-display font-bold text-lg text-navy">Notifications &amp; Safety</h2>
        <div className="divide-y divide-ivory-border">
          {[
            {
              title: "Live Order Updates",
              desc: "Real-time status changes while your food is prepared and delivered.",
              checked: orderUpdates,
              toggle: () => setOrderUpdates((v) => !v),
            },
            {
              title: "Exclusive Offers & Deals",
              desc: "Get notified about discounts from your favourite restaurants.",
              checked: offerAlerts,
              toggle: () => setOfferAlerts((v) => !v),
            },
            {
              title: "Strict Allergen & Diet Protection",
              desc: "Always block incompatible dishes across both web checkout and Genie AI.",
              checked: strictGuardrails,
              toggle: () => setStrictGuardrails((v) => !v),
            },
          ].map((item) => (
            <div key={item.title} className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-bold text-sm text-navy">{item.title}</p>
                <p className="text-xs text-muted mt-0.5">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                onClick={item.toggle}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  item.checked ? "bg-coral" : "bg-ivory-border"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    item.checked ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => notify("Settings saved!", "success")}
            className="btn-primary px-6"
          >
            Save Preferences
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderUpdates(true);
              setOfferAlerts(true);
              setStrictGuardrails(true);
              notify("Preferences reset.", "info");
            }}
            className="btn-secondary"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* MCP Connection Panel */}
      <div className="card-surface p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5 font-display font-bold text-lg text-navy">
          <Terminal className="w-5 h-5 text-coral" />
          Remote MCP Server (Streamable HTTP)
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted mb-1.5">
              Endpoint URL
            </p>
            <div className="flex gap-2">
              <input value={mcpUrl} readOnly className="input-field font-mono text-xs bg-ivory" />
              <button onClick={() => copyText(mcpUrl, "url")} className="btn-secondary shrink-0">
                {copiedUrl ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted mb-1.5">
              Bearer Token (for MCP Inspector)
            </p>
            <div className="flex gap-2">
              <input
                value={token}
                type="password"
                readOnly
                className="input-field font-mono text-xs bg-ivory"
              />
              <button onClick={() => copyText(token, "token")} className="btn-secondary shrink-0">
                {copiedToken ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <p className="text-xs text-muted">
            Tools: <code className="text-coral-dark font-semibold">search_restaurants</code>,{" "}
            <code className="text-coral-dark font-semibold">get_menu</code>,{" "}
            <code className="text-coral-dark font-semibold">add_to_cart</code>,{" "}
            <code className="text-coral-dark font-semibold">view_cart</code>,{" "}
            <code className="text-coral-dark font-semibold">preview_order</code>,{" "}
            <code className="text-coral-dark font-semibold">place_order</code>,{" "}
            <code className="text-coral-dark font-semibold">track_order</code>,{" "}
            <code className="text-coral-dark font-semibold">cancel_order</code>.
          </p>
        </div>
      </div>

      {/* System Status Cards */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center gap-2 font-display font-bold text-sm text-navy">
            <Server className="w-4 h-4 text-emerald-600" />
            Service Health
          </div>
          <p className="text-xs text-muted">
            Status: <strong className="text-emerald-700">{health?.status || "checking..."}</strong>
          </p>
          <p className="text-xs text-muted">
            Catalog: <strong className="text-navy">{health?.restaurants ?? "—"}</strong> restaurants ·{" "}
            <strong className="text-navy">{health?.dishes ?? "—"}</strong> dishes
          </p>
        </div>
        <div className="card-surface p-5 space-y-1.5">
          <div className="flex items-center gap-2 font-display font-bold text-sm text-navy">
            <ShieldCheck className="w-4 h-4 text-coral" />
            Active Protections
          </div>
          <p className="text-xs text-muted">
            Allergen blocking, diet checks, closed-kitchen protection, and &gt;₹2,000 confirmation enforced server-side.
          </p>
        </div>
      </div>
    </div>
  );
};
