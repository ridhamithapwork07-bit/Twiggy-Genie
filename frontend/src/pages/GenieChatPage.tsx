import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Wrench,
} from "lucide-react";
import { chatApi, extractErrorMessage, orderApi } from "../api/client";
import { DishCard } from "../components/DishCard";
import { FoodImage } from "../components/FoodImage";
import { RestaurantCard } from "../components/RestaurantCard";
import { useCart } from "../context/CartContext";
import type { ChatMessage, OrderPreview, ToolTrace } from "../types";
import { getDishImage } from "../utils/foodImages";

const QUICK_PROMPTS = [
  "Order something spicy under ₹300 that arrives in 30 minutes, no peanuts",
  "Find vegetarian food near me",
  "Show Jain friendly lunch options",
  "Track my order",
];

function renderSimpleMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith("**") && p.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-navy">
          {p.slice(2, -2)}
        </strong>
      );
    }
    if (p.startsWith("`") && p.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-peach/70 text-coral-dark text-xs font-mono font-semibold"
        >
          {p.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

export const GenieChatPage: React.FC = () => {
  const { cart, addToCart, refreshCart, notify } = useCart();
  const navigate = useNavigate();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedTrace, setExpandedTrace] = useState<Record<string, boolean>>({});
  const [placingPreview, setPlacingPreview] = useState<string | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [listening, setListening] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    chatApi
      .conversations()
      .then(async (convs) => {
        if (convs.length > 0) {
          const latest = await chatApi.getConversation(convs[0].id);
          setConversationId(latest.id);
          setMessages(
            latest.messages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              tool_trace: m.tool_trace || [],
              restaurants: m.ui_payload?.restaurants || [],
              dishes: m.ui_payload?.dishes || [],
              cart: m.ui_payload?.cart || null,
              preview: m.ui_payload?.preview || null,
              order: m.ui_payload?.order || null,
              mode: m.ui_payload?.mode,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const startNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setHighValueAck(false);
  };

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);

    const userMsgId = `tmp-u-${Date.now()}`;
    const assistantMsgId = `tmp-a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        tool_trace: [],
        restaurants: [],
        dishes: [],
      },
    ]);

    try {
      await chatApi.sendStream(
        { message: content, conversation_id: conversationId },
        {
          onMeta: (meta) => {
            setConversationId(meta.conversation_id);
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, mode: meta.mode } : m))
            );
          },
          onTool: (trace: ToolTrace) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, tool_trace: [...(m.tool_trace || []), trace] }
                  : m
              )
            );
          },
          onToken: (token) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + token } : m
              )
            );
          },
          onPayload: (payload) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      restaurants: payload.restaurants || [],
                      dishes: payload.dishes || [],
                      cart: payload.cart || null,
                      preview: payload.preview || null,
                      order: payload.order || null,
                    }
                  : m
              )
            );
            if (payload.cart || payload.order) {
              refreshCart();
            }
          },
        }
      );
      await refreshCart();
    } catch (err) {
      const msg = extractErrorMessage(err);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: `Sorry, something went wrong: ${msg}` }
            : m
        )
      );
      notify(msg, "error");
    } finally {
      setSending(false);
    }
  };

  const handleConfirmPreview = async (preview: OrderPreview) => {
    if (preview.requires_high_value_ack && !highValueAck) {
      notify("Please check the high-value confirmation box first.", "error");
      return;
    }
    setPlacingPreview(preview.confirmation_id);
    try {
      const order = await orderApi.place(preview.confirmation_id, highValueAck);
      await refreshCart();
      setHighValueAck(false);
      notify(`Order ${order.order_id} placed!`, "success");
      navigate(`/orders/${order.order_id}`, { state: { order } });
    } catch (err) {
      notify(extractErrorMessage(err), "error");
    } finally {
      setPlacingPreview(null);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      notify("Voice recognition is not supported in this browser.", "info");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: any) => {
      setInput(event.results[0][0].transcript);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="grid xl:grid-cols-12 gap-6">
      {/* Main Food Concierge Panel */}
      <div className="xl:col-span-8 flex flex-col card-surface overflow-hidden h-[calc(100vh-11rem)] min-h-[560px]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-ivory-border bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-peach text-coral flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-base text-navy leading-none">
                Genie Order Concierge
              </h1>
              <p className="text-xs text-muted mt-1">
                Describe cravings, budget or allergies — Genie checks real menus &amp; asks before ordering
              </p>
            </div>
          </div>
          <button onClick={startNewChat} className="btn-secondary text-xs py-2 px-3 shrink-0">
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>

        {/* Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-ivory/60">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-5 py-6">
              <div className="w-16 h-16 rounded-2xl bg-peach text-coral flex items-center justify-center shadow-sm">
                <Sparkles className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-display font-extrabold text-navy">
                  What would you like to eat?
                </h2>
                <p className="text-sm text-muted mt-1">
                  Genie respects your diet and allergies while picking dishes from open kitchens near you.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 w-full">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    onClick={() => sendMessage(qp)}
                    className="text-left text-xs font-medium bg-white hover:bg-coral-light border border-ivory-border hover:border-coral/40 rounded-xl p-3.5 text-navy shadow-sm transition-all"
                  >
                    "{qp}"
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="space-y-3">
                <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                      m.role === "user"
                        ? "bg-coral text-white font-medium rounded-tr-sm"
                        : "bg-white border border-ivory-border text-charcoal rounded-tl-sm"
                    }`}
                  >
                    {m.content ? (
                      m.role === "assistant" ? renderSimpleMarkdown(m.content) : m.content
                    ) : (
                      <span className="inline-flex items-center gap-2 text-muted">
                        <Loader2 className="w-4 h-4 animate-spin text-coral" />
                        Finding safe dishes...
                      </span>
                    )}
                  </div>
                </div>

                {/* Collapsible Tool Trace */}
                {m.role === "assistant" && m.tool_trace && m.tool_trace.length > 0 && (
                  <div>
                    <button
                      onClick={() =>
                        setExpandedTrace((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                      }
                      className="inline-flex items-center gap-2 text-xs font-semibold text-navy bg-white border border-ivory-border hover:border-coral/40 rounded-full px-3 py-1.5 shadow-sm transition-colors"
                    >
                      <Wrench className="w-3.5 h-3.5 text-coral" />
                      {m.tool_trace.length} kitchen check(s)
                      {expandedTrace[m.id] ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {expandedTrace[m.id] && (
                      <div className="mt-2 bg-white border border-ivory-border rounded-xl p-3 space-y-2 shadow-sm">
                        {m.tool_trace.map((t, idx) => (
                          <div
                            key={idx}
                            className="text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-ivory-border/60 last:border-0 pb-2 last:pb-0"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  t.status === "ok"
                                    ? "bg-emerald-500"
                                    : t.status === "blocked"
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                                }`}
                              />
                              <span className="text-navy font-bold">{t.tool}</span>
                              <span className="text-muted">({t.latency_ms}ms)</span>
                            </div>
                            <span className="text-muted">{t.summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Order Preview Card */}
                {m.preview && (
                  <div className="max-w-xl bg-white border-2 border-coral/40 rounded-2xl p-5 shadow-card space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="pill-badge bg-peach text-coral-dark text-[10px] mb-1">
                          CONFIRMATION REQUIRED
                        </span>
                        <h3 className="font-display font-bold text-lg text-navy">
                          {m.preview.restaurant_name}
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-muted">
                        {m.preview.confirmation_id}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-charcoal">
                      {m.preview.items.map((it) => (
                        <div key={it.dish_id} className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                              <FoodImage src={getDishImage(it.name)} alt={it.name} className="w-full h-full" />
                            </div>
                            <span className="font-medium truncate">
                              {it.quantity}× {it.name}
                            </span>
                          </div>
                          <span className="font-bold tabular-nums">₹{it.line_total.toFixed(0)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-display font-extrabold text-sm text-navy pt-2.5 border-t border-ivory-border">
                        <span>Total (incl. fees &amp; GST)</span>
                        <span className="tabular-nums">₹{m.preview.total.toFixed(2)}</span>
                      </div>
                    </div>

                    {m.preview.requires_high_value_ack && (
                      <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={highValueAck}
                          onChange={(e) => setHighValueAck(e.target.checked)}
                          className="mt-0.5 accent-amber-600"
                        />
                        <span>
                          <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                          Order exceeds ₹2,000. I explicitly confirm placing this high-value order.
                        </span>
                      </label>
                    )}

                    <button
                      onClick={() => handleConfirmPreview(m.preview!)}
                      disabled={placingPreview === m.preview.confirmation_id}
                      className="btn-primary w-full py-3 text-sm"
                    >
                      {placingPreview === m.preview.confirmation_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      Confirm &amp; Place Order · ₹{m.preview.total.toFixed(2)}
                    </button>
                  </div>
                )}

                {/* Order Placed / Tracked Card */}
                {m.order && (
                  <div className="max-w-xl bg-white border border-emerald-300 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-4">
                    <div>
                      <span className="pill-badge bg-emerald-50 text-emerald-700 text-[10px]">
                        {m.order.status.replace("_", " ")}
                      </span>
                      <p className="font-display font-bold text-navy mt-1">
                        {m.order.order_id} · {m.order.restaurant_name}
                      </p>
                      <p className="text-xs text-muted">
                        ₹{m.order.total.toFixed(2)} · ETA {m.order.eta_minutes} mins
                      </p>
                    </div>
                    <button
                      onClick={() => navigate(`/orders/${m.order!.order_id}`)}
                      className="btn-navy text-xs py-2 px-4 shrink-0"
                    >
                      Track Live
                    </button>
                  </div>
                )}

                {/* Dish Recommendation Cards */}
                {m.dishes && m.dishes.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    {m.dishes.slice(0, 4).map((d) => (
                      <DishCard key={d.id} dish={d} onAdd={(id) => addToCart(id)} />
                    ))}
                  </div>
                )}

                {/* Restaurant Cards fallback */}
                {(!m.dishes || m.dishes.length === 0) &&
                  m.restaurants &&
                  m.restaurants.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      {m.restaurants.slice(0, 4).map((r) => (
                        <RestaurantCard key={r.id} restaurant={r} compact />
                      ))}
                    </div>
                  )}
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-ivory-border bg-white flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={handleVoiceInput}
            className={`btn-secondary p-2.5 shrink-0 ${
              listening ? "border-coral text-coral bg-coral-light animate-pulse" : ""
            }`}
            title="Voice input"
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Try: spicy veg biryani under ₹300, no peanuts..."
            className="input-field"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-primary px-4 py-2.5 shrink-0"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>

      {/* Live Cart Panel */}
      <aside className="xl:col-span-4 card-surface p-5 flex flex-col gap-4 h-fit xl:sticky xl:top-24">
        <div className="flex items-center justify-between pb-3 border-b border-ivory-border">
          <div className="flex items-center gap-2 font-display font-bold text-navy">
            <ShoppingBag className="w-4 h-4 text-coral" />
            Your Cart
          </div>
          <span className="pill-badge bg-peach text-coral-dark text-xs">
            {cart?.item_count || 0} item(s)
          </span>
        </div>

        {!cart || cart.items.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-ivory-warm flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6 text-muted" />
            </div>
            <p className="text-sm font-semibold text-navy">Cart is empty</p>
            <p className="text-xs text-muted">
              Items you add from Genie recommendations appear here live.
            </p>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted">
              From <strong className="text-navy">{cart.restaurant_name}</strong>
            </p>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {cart.items.map((it) => (
                <div
                  key={it.cart_item_id}
                  className="flex items-center gap-3 bg-ivory rounded-xl p-2.5 border border-ivory-border"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                    <FoodImage src={getDishImage(it.name)} alt={it.name} className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-xs text-navy truncate">{it.name}</p>
                    <p className="text-[11px] text-muted">Qty {it.quantity}</p>
                  </div>
                  <span className="font-bold text-xs text-navy tabular-nums">
                    ₹{it.line_total.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 text-xs pt-3 border-t border-ivory-border text-muted">
              <div className="flex justify-between">
                <span>Item total</span>
                <span className="tabular-nums text-charcoal">₹{cart.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Fees &amp; GST</span>
                <span className="tabular-nums text-charcoal">
                  ₹{(cart.delivery_fee + cart.platform_fee + cart.tax).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between font-display font-extrabold text-sm text-navy pt-2 border-t border-ivory-border/70">
                <span>To Pay</span>
                <span className="tabular-nums">₹{cart.total.toFixed(2)}</span>
              </div>
            </div>
            <button onClick={() => navigate("/cart")} className="btn-primary w-full py-2.5 text-sm">
              Proceed to Checkout
            </button>
          </>
        )}
      </aside>
    </div>
  );
};
