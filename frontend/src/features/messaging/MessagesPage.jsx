import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Lock, MessageSquare, RefreshCw, Send } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  MAX_MESSAGE_LENGTH,
  buildMessagesQuery,
  createClientMessageId,
  getMessagingErrorMessage,
  isConversationReadOnly,
  normalizeConversation,
  normalizeMessage,
  unwrapMessagesResponse,
  validateMessageForm
} from "./messagingHelpers.js";

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export default function MessagesPage() {
  const { firebaseUser, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConversationId = searchParams.get("conversationId");

  const [conversations, setConversations] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [convoLoading, setConvoLoading] = useState(true);
  const [convoError, setConvoError] = useState("");

  const [activeId, setActiveId] = useState(requestedConversationId || null);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ hasMore: false, oldestId: null, newestId: null });
  const [msgLoading, setMsgLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [msgError, setMsgError] = useState("");

  const [body, setBody] = useState("");
  const [inputError, setInputError] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!firebaseUser) {
      setConvoLoading(false);
      return;
    }
    setConvoLoading(true);
    setConvoError("");
    try {
      const token = await firebaseUser.getIdToken();
      const [convResult, reqResult] = await Promise.allSettled([
        apiRequest("/conversations", { token }),
        apiRequest("/requests/mine", { token })
      ]);

      if (reqResult.status === "fulfilled") {
        const reqList = Array.isArray(reqResult.value) ? reqResult.value : reqResult.value?.data || [];
        setMyRequests(reqList);
      }

      if (convResult.status === "fulfilled") {
        const list = Array.isArray(convResult.value) ? convResult.value : convResult.value?.data || [];
        const normalized = list.map(item => normalizeConversation(item, profile)).filter(Boolean);
        setConversations(normalized);
        if (!activeId && normalized.length > 0) {
          setActiveId(normalized[0].id);
        }
      } else {
        throw convResult.reason;
      }
    } catch (err) {
      setConvoError(getMessagingErrorMessage(err, "load conversations"));
      setConversations([]);
    } finally {
      setConvoLoading(false);
    }
  }, [firebaseUser, profile, activeId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (requestedConversationId) {
      setActiveId(requestedConversationId);
    }
  }, [requestedConversationId]);

  const loadMessages = useCallback(
    async (conversationId, { beforeId = null, afterId = null, appendOlder = false, appendNewer = false } = {}) => {
      if (!firebaseUser || !conversationId) return;
      if (appendOlder) {
        setLoadingOlder(true);
      } else if (!appendNewer) {
        setMsgLoading(true);
      }
      setMsgError("");

      try {
        const token = await firebaseUser.getIdToken();
        const qs = buildMessagesQuery({ beforeId, afterId, limit: 50 });
        const data = await apiRequest(`/conversations/${conversationId}/messages${qs}`, { token });
        const unwrapped = unwrapMessagesResponse(data, profile);

        if (appendOlder) {
          setMessages(prev => [...unwrapped.items, ...prev]);
          setPagination(prev => ({
            ...unwrapped.pagination,
            newestId: prev.newestId ?? unwrapped.pagination.newestId
          }));
        } else if (appendNewer) {
          setMessages(prev => {
            const seen = new Set(prev.map(m => String(m.id)));
            const fresh = unwrapped.items.filter(m => !seen.has(String(m.id)));
            return fresh.length > 0 ? [...prev, ...fresh] : prev;
          });
          if (unwrapped.pagination.newestId !== null) {
            setPagination(prev => ({ ...prev, newestId: unwrapped.pagination.newestId }));
          }
        } else {
          setMessages(unwrapped.items);
          setPagination(unwrapped.pagination);
        }
      } catch (err) {
        setMsgError(getMessagingErrorMessage(err, "load messages"));
        if (!appendOlder && !appendNewer) {
          setMessages([]);
        }
      } finally {
        setMsgLoading(false);
        setLoadingOlder(false);
      }
    },
    [firebaseUser, profile]
  );

  useEffect(() => {
    if (activeId) {
      loadMessages(activeId);
    } else {
      setMessages([]);
      setPagination({ hasMore: false, oldestId: null, newestId: null });
    }
  }, [activeId, loadMessages]);

  const activeConversation = useMemo(
    () => conversations.find(c => String(c.id) === String(activeId)) || null,
    [conversations, activeId]
  );

  const readOnly = useMemo(
    () => isConversationReadOnly(activeConversation, myRequests),
    [activeConversation, myRequests]
  );

  function selectConversation(convoId) {
    setActiveId(convoId);
    const nextParams = new URLSearchParams(searchParams);
    if (convoId) {
      nextParams.set("conversationId", String(convoId));
    } else {
      nextParams.delete("conversationId");
    }
    setSearchParams(nextParams, { replace: true });
  }

  async function handleSend(e) {
    e.preventDefault();
    setInputError("");
    setSendError("");

    if (readOnly) {
      setSendError("This conversation is read-only because there is no active request.");
      return;
    }

    const validation = validateMessageForm({ body });
    if (!validation.valid) {
      setInputError(validation.error);
      return;
    }

    if (!firebaseUser || !activeId) {
      setSendError("Select a conversation first.");
      return;
    }

    const clientMessageId = createClientMessageId();
    setSending(true);
    try {
      const token = await firebaseUser.getIdToken();
      const created = await apiRequest(`/conversations/${activeId}/messages`, {
        method: "POST",
        token,
        body: { body: validation.cleaned, client_message_id: clientMessageId }
      });
      const normalized = normalizeMessage(created, profile) || {
        id: clientMessageId,
        conversationId: activeId,
        senderName: profile?.displayName || profile?.display_name || "You",
        body: validation.cleaned,
        clientMessageId,
        createdAt: new Date().toISOString(),
        isMine: true
      };
      setMessages(prev => [...prev, { ...normalized, isMine: true }]);
      setPagination(prev => ({ ...prev, newestId: normalized.id ?? prev.newestId }));
      setConversations(prev =>
        prev.map(c =>
          String(c.id) === String(activeId)
            ? { ...c, lastMessage: validation.cleaned, lastMessageAt: normalized.createdAt }
            : c
        )
      );
      setBody("");
    } catch (err) {
      setSendError(getMessagingErrorMessage(err, "send message"));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container-shell max-w-6xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Direct Communication</p>
          <h1 className="section-title">Messages</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Coordinate pickup times, material inspection, and questions on active material requests.
          </p>
        </div>

        <button
          type="button"
          onClick={loadConversations}
          disabled={convoLoading}
          className="btn-outline self-start sm:self-auto"
        >
          <RefreshCw size={16} className={convoLoading ? "animate-spin" : ""} aria-hidden="true" />
          <span>{convoLoading ? "Refreshing…" : "Refresh"}</span>
        </button>
      </div>

      {convoLoading ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading your conversations…
        </div>
      ) : convoError ? (
        <div className="notice mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <p className="font-semibold">{convoError}</p>
            <p className="mt-1 text-xs">
              Verify the backend server and <code>/api/conversations</code> endpoints are running.
            </p>
          </div>
          <button type="button" onClick={loadConversations} className="btn-outline self-start !px-4 !py-2 text-xs sm:self-auto">
            Try again
          </button>
        </div>
      ) : conversations.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <MessageSquare className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">No conversations yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Conversations are started automatically when you submit a material request on a listing.
          </p>
          <Link to="/materials" className="btn-primary mt-5">
            Browse materials
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-[320px_1fr]">
          <aside
            className={`rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm ${
              activeConversation ? "hidden md:block" : "block"
            }`}
            aria-label="Conversation list"
          >
            <h2 className="px-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Conversations ({conversations.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {conversations.map(convo => {
                const selected = String(convo.id) === String(activeId);
                return (
                  <li key={convo.id}>
                    <button
                      type="button"
                      onClick={() => selectConversation(convo.id)}
                      className={`w-full rounded-2xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        selected
                          ? "border-leaf bg-emerald-50/70"
                          : "border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-forest">{convo.otherParticipantName}</span>
                        {convo.unreadCount > 0 && (
                          <span className="rounded-full bg-leaf px-2 py-0.5 text-[11px] font-bold text-white">
                            {convo.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs font-semibold text-leaf">{convo.listingTitle}</p>
                      {convo.lastMessage && (
                        <p className="mt-1 truncate text-xs text-slate-500">{convo.lastMessage}</p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section
            className={`flex min-h-[420px] flex-col rounded-3xl border border-emerald-950/10 bg-white shadow-sm ${
              activeConversation ? "flex" : "hidden md:flex"
            }`}
            aria-label="Message thread"
          >
            {!activeConversation ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
                <MessageSquare className="mb-2 text-leaf" size={28} aria-hidden="true" />
                <p className="text-sm font-semibold text-forest">Select a conversation</p>
                <p className="mt-1 text-xs">Choose a thread from the list to read and reply.</p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => selectConversation(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 md:hidden"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Back</span>
                    </button>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-extrabold text-forest">
                        {activeConversation.otherParticipantName}
                      </h2>
                      {activeConversation.listingId ? (
                        <Link
                          to={`/materials/${activeConversation.listingId}`}
                          className="truncate text-xs font-semibold text-leaf hover:underline"
                        >
                          Listing: {activeConversation.listingTitle}
                        </Link>
                      ) : (
                        <p className="truncate text-xs text-slate-500">{activeConversation.listingTitle}</p>
                      )}
                    </div>
                  </div>

                  {pagination.newestId !== null && (
                    <button
                      type="button"
                      onClick={() => loadMessages(activeConversation.id, { afterId: pagination.newestId, appendNewer: true })}
                      disabled={msgLoading}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:underline disabled:opacity-50"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      <span>Check new</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
                  {pagination.hasMore && pagination.oldestId !== null && (
                    <div className="text-center">
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={() =>
                          loadMessages(activeConversation.id, {
                            beforeId: pagination.oldestId,
                            appendOlder: true
                          })
                        }
                        className="btn-outline !px-3 !py-1.5 text-xs"
                      >
                        {loadingOlder ? "Loading older…" : "Load older messages"}
                      </button>
                    </div>
                  )}

                  {msgLoading ? (
                    <p className="text-center text-sm text-slate-500">Loading messages…</p>
                  ) : msgError ? (
                    <div className="notice text-xs" role="alert">
                      {msgError}
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="text-center text-sm text-slate-500">
                      No messages in this conversation yet. Say hello to arrange pickup details.
                    </p>
                  ) : (
                    messages.map(msg => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm sm:max-w-[75%] ${
                            msg.isMine
                              ? "bg-forest text-white"
                              : "border border-slate-200 bg-sand/60 text-slate-800"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        </div>
                        <span className="mt-1 px-1 text-[11px] text-slate-400">
                          {msg.isMine ? "You" : msg.senderName}
                          {msg.createdAt ? ` · ${formatTime(msg.createdAt)}` : ""}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {readOnly ? (
                  <div
                    className="flex items-center gap-2 border-t border-slate-100 bg-slate-50 p-4 text-xs font-medium text-slate-600 sm:px-6"
                    role="status"
                  >
                    <Lock size={15} className="shrink-0 text-slate-500" aria-hidden="true" />
                    <span>
                      This conversation is read-only because there is no active material request (all linked requests are completed, rejected, or cancelled).
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleSend} className="border-t border-slate-100 p-4 sm:px-6" noValidate>
                    {inputError && (
                      <p className="mb-2 text-xs font-medium text-orange-800" role="alert">
                        {inputError}
                      </p>
                    )}
                    {sendError && (
                      <p className="notice mb-2 text-xs" role="alert">
                        {sendError}
                      </p>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <label htmlFor="chat-message-input" className="sr-only">
                          Message
                        </label>
                        <textarea
                          id="chat-message-input"
                          rows={2}
                          maxLength={MAX_MESSAGE_LENGTH}
                          placeholder="Write a message about availability or pickup…"
                          className="field text-sm"
                          value={body}
                          onChange={e => {
                            setBody(e.target.value);
                            if (inputError) setInputError("");
                            if (sendError) setSendError("");
                          }}
                          aria-invalid={Boolean(inputError)}
                        />
                      </div>
                      <button type="submit" disabled={sending} className="btn-primary shrink-0 !px-5 !py-3">
                        <Send size={15} aria-hidden="true" />
                        <span>{sending ? "Sending…" : "Send"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
