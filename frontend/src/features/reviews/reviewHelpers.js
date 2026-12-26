export function normalizeReview(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: raw.id,
    listingId: raw.listing_id ?? raw.listingId ?? null,
    requestId: raw.request_id ?? raw.requestId ?? null,
    reviewerId: raw.reviewer_id ?? raw.reviewerId ?? null,
    reviewerName: raw.reviewer_name ?? raw.reviewerName ?? raw.author_name ?? "Verified buyer",
    rating: Number(raw.rating ?? 0),
    comment: raw.comment ?? "",
    createdAt: raw.created_at ?? raw.createdAt ?? null
  };
}

export function computeReviewSummary(reviews) {
  const valid = (Array.isArray(reviews) ? reviews : [])
    .map(normalizeReview)
    .filter(item => item && Number.isFinite(item.rating) && item.rating >= 1 && item.rating <= 5);

  if (valid.length === 0) {
    return { count: 0, averageRating: null };
  }

  const total = valid.reduce((sum, item) => sum + item.rating, 0);
  return {
    count: valid.length,
    averageRating: Number((total / valid.length).toFixed(1))
  };
}

export function validateReviewForm({ rating, comment }) {
  const errors = {};
  const numericRating = Number(rating);

  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    errors.rating = "Select a star rating from 1 to 5.";
  }

  const trimmedComment = typeof comment === "string" ? comment.trim() : "";
  if (!trimmedComment) {
    errors.comment = "Please write a brief review comment.";
  } else if (trimmedComment.length < 3) {
    errors.comment = "Review comment must be at least 3 characters.";
  } else if (trimmedComment.length > 1000) {
    errors.comment = "Review comment must be 1000 characters or fewer.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      rating: numericRating,
      comment: trimmedComment
    }
  };
}

export function isDuplicateReviewError(error) {
  if (!error) return false;
  if (error.status === 409) return true;
  if (error.code && /DUPLICATE|ALREADY_REVIEWED/i.test(error.code)) return true;
  return /already reviewed|duplicate review|one review per/i.test(error.message || "");
}

export function getReviewErrorMessage(error, context = "load reviews") {
  if (!error) return `Could not ${context}.`;
  if (error.code === "NETWORK_ERROR") {
    return "Unable to reach the ReSource server to load reviews.";
  }
  if (error.status === 404 || error.status === 501) {
    return "Reviews endpoint is not available on the backend server yet.";
  }
  if (isDuplicateReviewError(error)) {
    return "You have already submitted a review for this listing/interaction.";
  }
  if (error.status === 403) {
    return error.message || "Only eligible buyers who interacted with this listing can submit a review.";
  }
  if (error.status === 401) {
    return "Please sign in again to submit a review.";
  }
  return error.message || `Could not ${context}.`;
}
