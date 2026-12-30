export const MAX_MESSAGE_LENGTH = 2000;

export function normalizeConversation(raw, profile = null) {
  if (!raw || typeof raw !== "object") return null;
  const profileId = profile?.id != null ? Number(profile.id) : null;
  const buyerId = raw.buyer_id ?? raw.buyerId ?? null;
  const sellerId = raw.seller_id ?? raw.sellerId ?? null;
  const buyerName = raw.buyer_name ?? raw.buyerName ?? "Buyer";
  const sellerName = raw.seller_name ?? raw.sellerName ?? "Seller";

  let otherParticipantName = raw.other_participant_name ?? raw.otherParticipantName ?? raw.participant_name ?? raw.participantName;
  if (!otherParticipantName) {
    if (profileId !== null && sellerId !== null && Number(sellerId) === profileId) {
      otherParticipantName = buyerName;
    } else if (profileId !== null && buyerId !== null && Number(buyerId) === profileId) {
      otherParticipantName = sellerName;
    } else {
      otherParticipantName = sellerName !== "Seller" ? sellerName : buyerName;
    }
  }

  return {
    id: raw.id,
    listingId: raw.listing_id ?? raw.listingId ?? raw.listing?.id ?? null,
    listingTitle: raw.listing_title ?? raw.listingTitle ?? raw.listing?.title ?? "Material listing",
    buyerId,
    sellerId,
    otherParticipantName,
    lastMessage: raw.last_message ?? raw.lastMessage ?? raw.last_message_body ?? "",
    lastMessageAt: raw.last_message_at ?? raw.lastMessageAt ?? raw.updated_at ?? raw.updatedAt ?? raw.created_at ?? raw.createdAt ?? null,
    unreadCount: Number(raw.unread_count ?? raw.unreadCount ?? 0)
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
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    readAt: raw.read_at ?? raw.readAt ?? null,
    isMine
  };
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
