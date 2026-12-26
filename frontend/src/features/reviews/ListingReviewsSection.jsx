import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MessageSquare, Star } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  computeReviewSummary,
  getReviewErrorMessage,
  isDuplicateReviewError,
  normalizeReview,
  validateReviewForm
} from "./reviewHelpers.js";

function formatReviewDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function StarDisplay({ rating }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(value => (
        <Star
          key={value}
          size={15}
          aria-hidden="true"
          className={value <= rating ? "fill-amber-400 text-amber-500" : "text-slate-300"}
        />
      ))}
    </div>
  );
}

export default function ListingReviewsSection({ listingId, sellerName, ownListing }) {
  const { firebaseUser } = useAuth();
  const location = useLocation();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [endpointMissing, setEndpointMissing] = useState(false);

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [duplicateBlocked, setDuplicateBlocked] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setEndpointMissing(false);
    try {
      const data = await apiRequest(`/listings/${listingId}/reviews`);
      const list = Array.isArray(data) ? data : data?.data || [];
      setReviews(list.map(normalizeReview).filter(Boolean));
    } catch (err) {
      if (err?.status === 404 || err?.status === 501) {
        setEndpointMissing(true);
      }
      setLoadError(getReviewErrorMessage(err, "load reviews"));
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const summary = useMemo(() => computeReviewSummary(reviews), [reviews]);

  function handleStarKeyDown(e, currentStar) {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = currentStar < 5 ? currentStar + 1 : 1;
      setRating(next);
      if (fieldErrors.rating) setFieldErrors(prev => ({ ...prev, rating: undefined }));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = currentStar > 1 ? currentStar - 1 : 5;
      setRating(next);
      if (fieldErrors.rating) setFieldErrors(prev => ({ ...prev, rating: undefined }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");

    const validation = validateReviewForm({ rating, comment });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    if (!firebaseUser) {
      setSubmitError("Please sign in to submit a review.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await firebaseUser.getIdToken();
      const created = await apiRequest(`/listings/${listingId}/reviews`, {
        method: "POST",
        token,
        body: validation.cleaned
      });
      const normalized = normalizeReview(created) || {
        id: Date.now(),
        listingId,
        reviewerName: firebaseUser.displayName || firebaseUser.email || "You",
        rating: validation.cleaned.rating,
        comment: validation.cleaned.comment,
        createdAt: new Date().toISOString()
      };
      setReviews(prev => [normalized, ...prev]);
      setRating(0);
      setComment("");
      setFieldErrors({});
      setSubmitSuccess("Thank you! Your review has been published.");
    } catch (err) {
      if (isDuplicateReviewError(err)) {
        setDuplicateBlocked(true);
      }
      setSubmitError(getReviewErrorMessage(err, "submit review"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className="mt-12 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm sm:p-8"
      aria-labelledby="seller-reviews-heading"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Seller Reputation</p>
          <h2 id="seller-reviews-heading" className="mt-1 text-2xl font-black text-forest">
            Ratings &amp; reviews{sellerName ? ` for ${sellerName}` : ""}
          </h2>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-sand/70 px-4 py-2.5 text-sm">
          {summary.count > 0 ? (
            <>
              <Star size={18} className="fill-amber-400 text-amber-500" aria-hidden="true" />
              <span className="font-extrabold text-forest">{summary.averageRating} / 5</span>
              <span className="text-slate-600">
                ({summary.count} review{summary.count === 1 ? "" : "s"})
              </span>
            </>
          ) : (
            <span className="text-slate-600">No ratings yet</span>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h3 className="text-base font-extrabold text-forest">Leave a review</h3>
          <p className="mt-1 text-xs text-slate-500">
            One review per buyer per completed or verified interaction.
          </p>

          {!firebaseUser ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-sand/50 p-4 text-sm text-slate-700">
              <p>Sign in with your buyer account to rate this seller after your visit or exchange.</p>
              <Link
                to="/login"
                state={{ from: location }}
                className="btn-primary mt-3 !px-4 !py-2 text-xs"
              >
                Sign in to review
              </Link>
            </div>
          ) : ownListing ? (
            <p className="notice mt-4 text-xs">You cannot review your own listing.</p>
          ) : duplicateBlocked ? (
            <p className="notice mt-4 text-xs" role="status">
              You have already submitted a review for this listing/interaction.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
              <div>
                <span id="star-rating-label" className="block text-sm font-semibold text-slate-700">
                  Rating (1–5 stars)
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="star-rating-label"
                  className="mt-2 flex items-center gap-1.5"
                >
                  {[1, 2, 3, 4, 5].map(starValue => {
                    const selected = rating === starValue;
                    const filled = starValue <= rating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${starValue} star${starValue === 1 ? "" : "s"}`}
                        tabIndex={selected || (rating === 0 && starValue === 1) ? 0 : -1}
                        onClick={() => {
                          setRating(starValue);
                          if (fieldErrors.rating) setFieldErrors(prev => ({ ...prev, rating: undefined }));
                          if (submitError) setSubmitError("");
                        }}
                        onKeyDown={e => handleStarKeyDown(e, starValue)}
                        className="rounded-xl border border-slate-200 p-2 transition hover:border-amber-300 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                      >
                        <Star
                          size={22}
                          aria-hidden="true"
                          className={filled ? "fill-amber-400 text-amber-500" : "text-slate-300"}
                        />
                      </button>
                    );
                  })}
                  {rating > 0 && (
                    <span className="ml-2 text-xs font-semibold text-slate-600">{rating} / 5</span>
                  )}
                </div>
                {fieldErrors.rating && (
                  <p className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                    {fieldErrors.rating}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="review-comment" className="block text-sm font-semibold text-slate-700">
                  Your experience
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  placeholder="Share feedback on material accuracy, condition, and pickup communication…"
                  className="field mt-2 text-sm"
                  value={comment}
                  onChange={e => {
                    setComment(e.target.value);
                    if (fieldErrors.comment) setFieldErrors(prev => ({ ...prev, comment: undefined }));
                    if (submitError) setSubmitError("");
                  }}
                  aria-invalid={Boolean(fieldErrors.comment)}
                  aria-describedby={fieldErrors.comment ? "review-comment-err" : undefined}
                />
                {fieldErrors.comment && (
                  <p id="review-comment-err" className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                    {fieldErrors.comment}
                  </p>
                )}
              </div>

              {submitError && (
                <div className="notice text-xs" role="alert">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
                  role="status"
                >
                  {submitSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || endpointMissing}
                className="btn-primary !px-5 !py-2.5 text-sm"
              >
                {submitting ? "Submitting…" : "Submit review"}
              </button>
            </form>
          )}
        </div>

        <div>
          <h3 className="text-base font-extrabold text-forest">Review history</h3>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading reviews…</p>
          ) : loadError ? (
            <div className="notice mt-4 text-xs" role="alert">
              {loadError}
            </div>
          ) : reviews.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              <MessageSquare className="mx-auto mb-2 text-leaf" size={24} aria-hidden="true" />
              No reviews for this listing yet.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {reviews.map(review => (
                <li
                  key={review.id}
                  className="rounded-2xl border border-slate-200 bg-sand/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-forest">{review.reviewerName}</span>
                    <StarDisplay rating={review.rating} />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-700">{review.comment}</p>
                  {review.createdAt && (
                    <p className="mt-2 text-xs text-slate-400">{formatReviewDate(review.createdAt)}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
