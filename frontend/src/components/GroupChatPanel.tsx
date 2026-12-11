import { useCallback, useEffect, useRef, useState } from "react";
import { Megaphone, MessageSquare, Plus, Send, Share2, ShoppingBag } from "lucide-react";
import { catalogApi, groupApi } from "../api/endpoints";
import { extractErrorMessage } from "../api/client";
import { getGroupSocket } from "../api/socket";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import type { GroupChatMessage, Product } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

interface GroupChatPanelProps {
  groupId: number;
  storeId: number;
  isJoinedOrAdmin: boolean;
  canAnnounce: boolean;
  onGroupUpdated?: () => void;
}

export function GroupChatPanel({
  groupId,
  storeId,
  isJoinedOrAdmin,
  canAnnounce,
  onGroupUpdated,
}: GroupChatPanelProps) {
  const { user, token } = useAuth();
  const { addToCart } = useCart();

  const [messages, setMessages] = useState<GroupChatMessage[]>([]);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [text, setText] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<number | "">("");
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatErr, setChatErr] = useState<string | null>(null);
  const [chatInfo, setChatInfo] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    try {
      const [msgs, prods] = await Promise.all([
        groupApi.messages(groupId),
        catalogApi.products({ storeId }),
      ]);
      setMessages(msgs);
      setStoreProducts(prods);
    } catch {
      // ignore initial auth race
    }
  }, [groupId, storeId, user]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Real-time Socket.IO connection for instant messages & pool progress updates
  useEffect(() => {
    if (!user || !token) return;
    const socket = getGroupSocket(token);
    if (!socket) return;

    socket.emit("group:join_room", groupId);

    const handleIncomingMessage = (msg: GroupChatMessage) => {
      if (msg.groupOrderId !== groupId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };

    const handleGroupChanged = (updated: { id?: number }) => {
      if (updated?.id === groupId) {
        onGroupUpdated?.();
      }
    };

    socket.on("chat:message", handleIncomingMessage);
    socket.on("group:updated", handleGroupChanged);

    return () => {
      socket.emit("group:leave_room", groupId);
      socket.off("chat:message", handleIncomingMessage);
      socket.off("group:updated", handleGroupChanged);
    };
  }, [groupId, user, token, onGroupUpdated]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !selectedProductId) return;
    setSending(true);
    setChatErr(null);

    try {
      const prod = storeProducts.find((p) => p.id === Number(selectedProductId));
      const finalText =
        text.trim() ||
        (prod ? `Shared item: ${prod.name} (${prod.unitLabel}) — ${formatCurrency(prod.price)}` : "");

      const messageType = isAnnouncement
        ? "ANNOUNCEMENT"
        : selectedProductId
        ? "PRODUCT_SHARE"
        : "TEXT";

      const created = await groupApi.sendMessage(groupId, {
        content: finalText,
        messageType,
        productId: selectedProductId ? Number(selectedProductId) : null,
      });

      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setText("");
      setSelectedProductId("");
      setIsAnnouncement(false);
    } catch (err) {
      setChatErr(extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleQuickAddShared = async (productId: number, name: string) => {
    try {
      await addToCart(productId, 1, false);
      setChatInfo(`Added 1 × ${name} from chat to your cart.`);
    } catch (err) {
      setChatErr(extractErrorMessage(err));
    }
  };

  return (
    <div data-testid="group-chat-panel" className="gc-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[var(--gc-primary)]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--gc-ink)]">
              Neighbourhood <em className="italic font-normal text-[var(--gc-primary)]">Group Chat</em>
            </h2>
            <p className="text-[11px] text-[var(--gc-muted)]">
              Discuss items, coordinate pickup times &amp; share products live via Socket.IO
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gc-ivory)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gc-primary)]">
          <span className="h-2 w-2 rounded-full bg-[#064C3B] animate-pulse" />
          Live Sync
        </span>
      </div>

      {chatErr && (
        <div className="rounded-xl border border-[#74302A]/40 bg-[#74302A]/10 px-3 py-2 text-xs text-[var(--gc-ink)]">
          {chatErr}
        </div>
      )}
      {chatInfo && (
        <div className="rounded-xl border border-[var(--gc-primary)]/40 bg-[var(--gc-ivory)] px-3 py-2 text-xs text-[var(--gc-ink)]">
          {chatInfo}
        </div>
      )}

      {!user ? (
        <p className="text-xs text-[var(--gc-muted)] py-6 text-center">
          Sign in to read and chat with neighbours in this group order.
        </p>
      ) : (
        <>
          <div
            ref={listRef}
            data-testid="group-chat-messages"
            className="h-72 overflow-y-auto rounded-xl border border-[var(--gc-border)] bg-[var(--gc-bg)] p-3.5 space-y-2.5"
          >
            {messages.length === 0 ? (
              <p className="text-center text-xs text-[var(--gc-muted)] py-12">
                No messages yet. Say hello or share a product recommendation with neighbours!
              </p>
            ) : (
              messages.map((m) => {
                if (m.messageType === "SYSTEM") {
                  return (
                    <div key={m.id} className="text-center py-1">
                      <span className="inline-block rounded-full bg-[var(--gc-ivory)] px-3 py-1 text-[11px] font-medium text-[var(--gc-muted)]">
                        {m.content}
                      </span>
                    </div>
                  );
                }

                const isAnnounce = m.messageType === "ANNOUNCEMENT";
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs border ${
                      isAnnounce
                        ? "border-[#C59A42] bg-[#C59A42]/15"
                        : "border-[var(--gc-border)] bg-[var(--gc-surface)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-[var(--gc-ink)] inline-flex items-center gap-1.5">
                        {m.senderDisplayName}
                        {isAnnounce && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#74302A] px-2 py-0.5 text-[10px] font-bold text-[#F3F0E7]">
                            <Megaphone className="h-2.5 w-2.5" />
                            Announcement
                          </span>
                        )}
                      </span>
                      <span className="text-[10px] text-[var(--gc-muted)]">
                        {formatDateTime(m.createdAt)}
                      </span>
                    </div>

                    <p className="text-[var(--gc-ink)] leading-relaxed">{m.content}</p>

                    {m.productSnapshot && (
                      <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--gc-border)] bg-[var(--gc-bg)] p-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <ShoppingBag className="h-4 w-4 text-[var(--gc-primary)] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--gc-ink)] truncate">
                              {m.productSnapshot.name}{" "}
                              <span className="font-normal text-[var(--gc-muted)]">
                                ({m.productSnapshot.unitLabel})
                              </span>
                            </div>
                            <div className="gc-numeral text-xs font-semibold text-[var(--gc-primary)]">
                              {formatCurrency(m.productSnapshot.price)} · <span className="font-sans font-normal">{m.productSnapshot.storeName}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleQuickAddShared(m.productSnapshot!.id, m.productSnapshot!.name)
                          }
                          className="gc-btn-secondary py-1 px-2.5 text-[11px] shrink-0"
                        >
                          <Plus className="h-3 w-3" />
                          Add
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {isJoinedOrAdmin ? (
            <form onSubmit={(e) => void handleSend(e)} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Share product from store"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value ? Number(e.target.value) : "")}
                  className="gc-input sm:w-56 text-xs"
                >
                  <option value="">Share a product (optional)</option>
                  {storeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.price)}
                    </option>
                  ))}
                </select>

                <div className="flex-1 flex gap-2">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Discuss delivery timing, quality, or split..."
                    data-testid="group-chat-input"
                    className="gc-input flex-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sending || (!text.trim() && !selectedProductId)}
                    data-testid="group-chat-send-btn"
                    className="gc-btn-primary px-4 text-xs shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </div>
              </div>

              {canAnnounce && (
                <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[var(--gc-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnnouncement}
                    onChange={(e) => setIsAnnouncement(e.target.checked)}
                  />
                  Post as Group Admin Announcement
                </label>
              )}
            </form>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-[var(--gc-border)] bg-[var(--gc-bg)] px-3.5 py-2.5 text-xs text-[var(--gc-muted)]">
              <span>Join this group order to send chat messages &amp; share products.</span>
              <Share2 className="h-3.5 w-3.5" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
