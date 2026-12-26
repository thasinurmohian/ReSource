export const REQUEST_STATUS_META = {
  pending: {
    label: "Pending",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200"
  },
  accepted: {
    label: "Accepted",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200"
  },
  rejected: {
    label: "Rejected",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200"
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200"
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200"
  }
};

export function getRequestStatusMeta(status) {
  const key = String(status || "pending").toLowerCase();
  return (
    REQUEST_STATUS_META[key] || {
      label: status || "Unknown",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200"
    }
  );
}

export function isOwnListing(listing, profile) {
  if (!listing || !profile) return false;
  const sellerId = listing.seller_id ?? listing.sellerId;
  if (sellerId === null || sellerId === undefined || profile.id === null || profile.id === undefined) {
    return false;
  }
  return Number(sellerId) === Number(profile.id);
}

export function normalizeRequest(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: raw.id,
    listingId: raw.listing_id ?? raw.listingId ?? raw.listing?.id ?? null,
    listingTitle: raw.listing_title ?? raw.listingTitle ?? raw.listing?.title ?? "Material listing",
    listingUnit: raw.listing_unit ?? raw.listingUnit ?? raw.unit ?? raw.listing?.unit ?? "unit",
    listingPrice: raw.listing_price ?? raw.listingPrice ?? raw.listing?.price ?? null,
    listingIsFree: Boolean(raw.listing_is_free ?? raw.listingIsFree ?? raw.is_free ?? raw.isFree ?? raw.listing?.is_free),
    buyerId: raw.buyer_id ?? raw.buyerId ?? null,
    sellerId: raw.seller_id ?? raw.sellerId ?? null,
    buyerName: raw.buyer_name ?? raw.buyerName ?? "Buyer",
    sellerName: raw.seller_name ?? raw.sellerName ?? "Seller",
    requestedQuantity: Number(raw.requested_quantity ?? raw.requestedQuantity ?? raw.quantity ?? 0),
    message: raw.message ?? "",
    status: String(raw.status || "pending").toLowerCase(),
    latestOfferPrice:
      raw.latest_offered_price ?? raw.latestOfferedPrice ?? raw.offered_price ?? raw.offeredPrice ?? null,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null
  };
}

export function normalizeOffer(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: raw.id,
    requestId: raw.request_id ?? raw.requestId ?? null,
    senderId: raw.sender_id ?? raw.senderId ?? null,
    senderName: raw.sender_name ?? raw.senderName ?? "Participant",
    senderRole: raw.sender_role ?? raw.senderRole ?? null,
    offeredPrice: Number(raw.offered_price ?? raw.offeredPrice ?? 0),
    note: raw.note ?? "",
    createdAt: raw.created_at ?? raw.createdAt ?? null
  };
}

export function splitRequestsByRole(requests, profile) {
  const safeList = Array.isArray(requests) ? requests.map(normalizeRequest).filter(Boolean) : [];
  const profileId = profile?.id != null ? Number(profile.id) : null;

  const buyerRequests = [];
  const sellerRequests = [];

  for (const item of safeList) {
    const isSeller = profileId !== null && item.sellerId !== null && Number(item.sellerId) === profileId;
    const isBuyer = profileId !== null && item.buyerId !== null && Number(item.buyerId) === profileId;

    if (isSeller) {
      sellerRequests.push(item);
    } else if (isBuyer) {
      buyerRequests.push(item);
    } else if (profile?.role === "seller") {
      sellerRequests.push(item);
    } else {
      buyerRequests.push(item);
    }
  }

  return { buyerRequests, sellerRequests };
}

export function validateRequestForm({ requestedQuantity, message }, listing = null) {
  const errors = {};
  const qtyNum = Number(requestedQuantity);

  if (requestedQuantity === "" || requestedQuantity === null || requestedQuantity === undefined || !Number.isFinite(qtyNum)) {
    errors.requestedQuantity = "Enter a valid quantity.";
  } else if (qtyNum < 0.001) {
    errors.requestedQuantity = "Quantity must be at least 0.001.";
  } else if (listing?.quantity !== undefined && listing?.quantity !== null && Number.isFinite(Number(listing.quantity))) {
    const available = Number(listing.quantity);
    if (qtyNum > available) {
      errors.requestedQuantity = `Requested quantity cannot exceed available quantity (${available} ${listing.unit || ""}).`.trim();
    }
  }

  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (trimmedMessage.length > 1000) {
    errors.message = "Message must be 1000 characters or fewer.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      requestedQuantity: qtyNum,
      message: trimmedMessage
    }
  };
}

export function validateOfferForm({ offeredPrice, note }) {
  const errors = {};
  const rawPrice = typeof offeredPrice === "string" ? offeredPrice.trim() : offeredPrice;
  const priceNum = Number(rawPrice);

  if (rawPrice === "" || rawPrice === null || rawPrice === undefined || !Number.isFinite(priceNum)) {
    errors.offeredPrice = "Enter a valid numeric price offer.";
  } else if (priceNum < 0) {
    errors.offeredPrice = "Price offer cannot be negative.";
  } else if (priceNum > 100000000) {
    errors.offeredPrice = "Price offer exceeds the maximum allowed amount.";
  }

  const trimmedNote = typeof note === "string" ? note.trim() : "";
  if (trimmedNote.length > 500) {
    errors.note = "Offer note must be 500 characters or fewer.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      offeredPrice: Number(priceNum.toFixed(2)),
      note: trimmedNote
    }
  };
}

export function getRequestErrorMessage(error, actionLabel = "request") {
  if (!error) return `Could not complete ${actionLabel}.`;
  if (error.code === "NETWORK_ERROR") {
    return "Unable to reach the ReSource server. Ensure the backend is running and try again.";
  }
  if (error.status === 404 || error.status === 501) {
    return `The ${actionLabel} endpoint is not available on the backend server yet.`;
  }
  if (error.status === 401) {
    return "Please sign in again to verify your session.";
  }
  if (error.status === 403) {
    return error.message || "You are not authorized to perform this action.";
  }
  return error.message || `Could not complete ${actionLabel}.`;
}
