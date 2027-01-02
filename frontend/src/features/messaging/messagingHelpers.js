import { ACTIVE_REQUEST_STATUSES, TERMINAL_REQUEST_STATUSES, normalizeRequest } from "../requests/requestHelpers.js";

export const MAX_MESSAGE_LENGTH = 2000;

export function createClientMessageId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeConversation(raw, profile = null) {
  if (!raw || typeof raw !== "object") return null;
  const profileId = profile?.id != null ? Number(profile.id) : null;
  const buyerId = raw.buyer_id ?? raw.buyerId ?? null;
  const sellerId = raw.seller_id ?? raw.sellerId ?? null;
  const buyerName = raw.buyer_name ?? raw.buyerName ?? "Buyer";
  const sellerName = raw.seller_name ?? raw.sellerName ?? "Seller";

  const otherParticipantObj =
    raw.other_participant && typeof raw.other_participant === "object"
      ? raw.other_participant
      : raw.otherParticipant && typeof raw.otherParticipant === "object"
        ? raw.otherParticipant
        : null;

  let otherParticipantName =
    otherParticipantObj?.name ??
    raw.other_participant_name ??
    raw.otherParticipantName ??
    raw.participant_name ??
    raw.participantName;

  if (!otherParticipantName) {
    if (profileId !== null && sellerId !== null && Number(sellerId) === profileId) {
      otherParticipantName = buyerName;
    } else if (profileId !== null && buyerId !== null && Number(buyerId) === profileId) {
      otherParticipantName = sellerName;
    } else {
      otherParticipantName = sellerName !== "Seller" ? sellerName : buyerName;
    }
  }

  let lastMessage = "";
  let lastMessageAt = null;
  if (raw.last_message && typeof raw.last_message === "object") {
    lastMessage = raw.last_message.body ?? "";
    lastMessageAt = raw.last_message.created_at ?? raw.last_message.createdAt ?? null;
  } else if (raw.lastMessage && typeof raw.lastMessage === "object") {
    lastMessage = raw.lastMessage.body ?? "";
    lastMessageAt = raw.lastMessage.created_at ?? raw.lastMessage.createdAt ?? null;
  } else {
    lastMessage = raw.last_message ?? raw.lastMessage ?? raw.last_message_body ?? "";
  }

  const rawHasActive = raw.has_active_request ?? raw.hasActiveRequest;
  const rawReqStatus = raw.request_status ?? raw.requestStatus ?? null;

  return {
    id: raw.id,
    listingId: raw.listing_id ?? raw.listingId ?? raw.listing?.id ?? null,
    listingTitle: raw.listing_title ?? raw.listingTitle ?? raw.listing?.title ?? "Material listing",
    buyerId,
    sellerId,
    otherParticipantId: otherParticipantObj?.id ?? null,
    otherParticipantName,
    lastMessage: typeof lastMessage === "string" ? lastMessage : "",
    lastMessageAt:
      lastMessageAt ??
      raw.last_message_at ??
      raw.lastMessageAt ??
      raw.updated_at ??
      raw.updatedAt ??
      raw.created_at ??
      raw.createdAt ??
      null,
    unreadCount: Number(raw.unread_count ?? raw.unreadCount ?? 0),
    hasActiveRequest: rawHasActive !== undefined ? Boolean(rawHasActive) : null,
    requestStatus: rawReqStatus ? String(rawReqStatus).toLowerCase() : null
  };
}

export function normalizeMessage(raw, profile = null) {
  if (!raw || typeof raw !== "object") return null;
  const senderId = raw.sender_id ?? raw.senderId ?? null;
  const profileId = profile?.id != null ? Number(profile.id) : null;
  const isMine =
    raw.isMine !== undefined
      ? Boolean(raw.isMine)
      : profileId !== null && senderId !== null
        ? Number(senderId) === profileId
        : false;

  return {
    id: raw.id,
    conversationId: raw.conversation_id ?? raw.conversationId ?? null,
    senderId,
    senderName: raw.sender_name ?? raw.senderName ?? (isMine ? "You" : "Participant"),
    body: raw.body ?? raw.message ?? "",
    clientMessageId: raw.client_message_id ?? raw.clientMessageId ?? null,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    readAt: raw.read_at ?? raw.readAt ?? null,
    isMine
  };
}

export function unwrapMessagesResponse(data, profile = null) {
  if (Array.isArray(data)) {
    const items = data.map(item => normalizeMessage(item, profile)).filter(Boolean);
    return {
      items,
      pagination: {
        limit: items.length,
        hasMore: false,
        oldestId: items.length > 0 ? items[0].id : null,
        newestId: items.length > 0 ? items[items.length - 1].id : null
      }
    };
  }

  const obj = data && typeof data === "object" ? data : {};
  const rawItems = Array.isArray(obj.items) ? obj.items : Array.isArray(obj.messages) ? obj.messages : [];
  const items = rawItems.map(item => normalizeMessage(item, profile)).filter(Boolean);
  const rawPage = obj.pagination && typeof obj.pagination === "object" ? obj.pagination : {};

  return {
    items,
    pagination: {
      limit: Number(rawPage.limit ?? 50),
      hasMore: Boolean(rawPage.has_more ?? rawPage.hasMore),
      oldestId: rawPage.oldest_id ?? rawPage.oldestId ?? (items.length > 0 ? items[0].id : null),
      newestId: rawPage.newest_id ?? rawPage.newestId ?? (items.length > 0 ? items[items.length - 1].id : null)
    }
  };
}

export function buildMessagesQuery({ beforeId = null, afterId = null, limit = 50 } = {}) {
  const params = new URLSearchParams();
  if (limit !== null && limit !== undefined) {
    params.set("limit", String(limit));
  }
  // Backend contract forbids sending both before_id and after_id simultaneously.
  if (beforeId !== null && beforeId !== undefined && beforeId !== "") {
    params.set("before_id", String(beforeId));
  } else if (afterId !== null && afterId !== undefined && afterId !== "") {
    params.set("after_id", String(afterId));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

export function isConversationReadOnly(conversation, requests = []) {
  if (!conversation) return false;
  if (conversation.hasActiveRequest === false) return true;
  if (conversation.hasActiveRequest === true) return false;
  if (conversation.requestStatus) {
    if (ACTIVE_REQUEST_STATUSES.includes(conversation.requestStatus)) return false;
    if (TERMINAL_REQUEST_STATUSES.includes(conversation.requestStatus)) return true;
  }

  const normalizedReqs = (Array.isArray(requests) ? requests : [])
    .map(normalizeRequest)
    .filter(Boolean);

  const matching = normalizedReqs.filter(
    req => req.conversationId !== null && String(req.conversationId) === String(conversation.id)
  );
  if (matching.length === 0) return false;

  return !matching.some(req => ACTIVE_REQUEST_STATUSES.includes(req.status));
}

export function validateMessageForm({ body }) {
  const trimmed = typeof body === "string" ? body.trim() : "";
  if (!trimmed) {
    return { valid: false, error: "Please enter a message before sending.", cleaned: "" };
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return {
      valid: false,
      error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      cleaned: trimmed
    };
  }
  return { valid: true, error: null, cleaned: trimmed };
}

export function getMessagingErrorMessage(error, action = "load conversations") {
  if (!error) return `Could not ${action}.`;
  if (error.code === "NETWORK_ERROR") {
    return "Unable to reach the ReSource server for messaging.";
  }
  if (error.status === 404 || error.status === 501) {
    return "Messaging endpoints (/api/conversations) are not available on the backend server yet.";
  }
  if (error.status === 403) {
    return error.message || "Only conversation participants can access these messages.";
  }
  if (error.status === 401) {
    return "Please sign in again to use messaging.";
  }
  return error.message || `Could not ${action}.`;
}
