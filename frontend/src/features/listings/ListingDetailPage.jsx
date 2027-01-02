import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Heart,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  Trash2
} from "lucide-react";
import { apiRequest, apiRequestDetailed } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { useWishlist } from "../wishlist/WishlistContext.jsx";
import ListingReviewsSection from "../reviews/ListingReviewsSection.jsx";
import MaterialImage from "./MaterialImage.jsx";
import { extractListingImages } from "./listingHelpers.js";
import {
  getRequestErrorMessage,
  isOwnListing,
  validateOfferForm,
  validateRequestForm
} from "../requests/requestHelpers.js";
import {
  extractListingCoordinates,
  formatDistance,
  getListingDistanceKm,
  loadSavedLocation
} from "./locationHelpers.js";

function formatAvailabilityDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export default function ListingDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const { isSaved, toggleItem } = useWishlist();

  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [userLocation] = useState(() => loadSavedLocation());
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [requestedQuantity, setRequestedQuantity] = useState("1");
  const [message, setMessage] = useState("");
  const [includeOffer, setIncludeOffer] = useState(false);
  const [offeredPrice, setOfferedPrice] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [requestError, setRequestError] = useState("");
  const [requestSuccess, setRequestSuccess] = useState("");
  const [createdConversationId, setCreatedConversationId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const qtyInputRef = useRef(null);

  useEffect(() => {
    setError("");
    setItem(null);
    setSelectedImageIdx(0);
    setConfirmDelete(false);
    setDeleteError("");
    apiRequest(`/listings/${id}`)
      .then(data => {
        setItem(data);
        const qty = Number(data?.quantity);
        if (Number.isFinite(qty) && qty > 0 && qty < 1) {
          setRequestedQuantity(String(qty));
        }
      })
      .catch(e => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="container-shell py-16">
        <p className="notice">{error}</p>
        <Link className="mt-4 inline-block underline" to="/materials">
          Back to materials
        </Link>
      </div>
    );
  }
  if (!item) return <div className="container-shell py-16">Loading material…</div>;

  const images = extractListingImages(item);
  const activeImageItem =
    images.length > 0 ? { ...item, imageUrls: [images[selectedImageIdx] || images[0]] } : item;
  const listingCoords = extractListingCoordinates(item);
  const distanceKm = getListingDistanceKm(item, userLocation);
  const isFree = Boolean(item.is_free || item.isFree);
  const ownListing = isOwnListing(item, profile);
  const saved = isSaved(item.id);
  const availableUntilLabel = formatAvailabilityDate(item.available_until ?? item.availableUntil);

  async function handleDeleteListing() {
    if (!firebaseUser) return;
    setDeleteError("");
    setDeleting(true);
    try {
      const token = await firebaseUser.getIdToken();
      await apiRequest(`/listings/${item.id}`, {
        method: "DELETE",
        token
      });
      navigate("/materials", { replace: true });
    } catch (err) {
      setDeleteError(err.message || "Could not delete listing.");
      setDeleting(false);
    }
  }

  async function handleRequestSubmit(e) {
    e.preventDefault();
    setRequestError("");
    setRequestSuccess("");
    setCreatedConversationId(null);

    const reqValidation = validateRequestForm({ requestedQuantity, message }, item);
    const nextErrors = { ...reqValidation.errors };

    let offerValidation = null;
    if (includeOffer && !isFree) {
      offerValidation = validateOfferForm({ offeredPrice, note: message });
      if (!offerValidation.valid) {
        Object.assign(nextErrors, offerValidation.errors);
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    if (!firebaseUser) {
      setRequestError("Please sign in to send a material request.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await firebaseUser.getIdToken();
      const { data: created, headers } = await apiRequestDetailed("/requests", {
        method: "POST",
        token,
        body: {
          listingId: item.id,
          requestedQuantity: reqValidation.cleaned.requestedQuantity,
          message: reqValidation.cleaned.message
        }
      });

      const isIdempotentReplay = headers?.get?.("X-Idempotent-Replay") === "true";
      const createdId = created?.id ?? created?.request_id ?? created?.requestId;
      const convoId = created?.conversation_id ?? created?.conversationId ?? null;
      setCreatedConversationId(convoId);

      if (offerValidation && createdId) {
        try {
          await apiRequest(`/requests/${createdId}/offers`, {
            method: "POST",
            token,
            body: {
              action: "counter",
              unit_price: offerValidation.cleaned.unit_price,
              ...(offerValidation.cleaned.note ? { note: offerValidation.cleaned.note } : {})
            }
          });
          setRequestSuccess(
            isIdempotentReplay
              ? "You already have an active request for this listing — your price offer was attached."
              : "Your material request, conversation, and price offer were sent to the seller."
          );
        } catch (offerErr) {
          setRequestSuccess(
            `${
              isIdempotentReplay
                ? "You already have an active request for this listing."
                : "Your material request was sent."
            } The initial price offer could not be attached (${getRequestErrorMessage(
              offerErr,
              "price offer"
            )}).`
          );
        }
      } else {
        setRequestSuccess(
          isIdempotentReplay
            ? "You already have an active request for this listing — opened your existing request."
            : "Your material request was sent and a direct conversation was started with the seller."
        );
      }

      setMessage("");
      setOfferedPrice("");
      setIncludeOffer(false);
      setFieldErrors({});
    } catch (err) {
      setRequestError(getRequestErrorMessage(err, "material request"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container-shell py-12">
      <Link to="/materials" className="inline-flex items-center gap-2 text-sm text-leaf">
        <ArrowLeft size={16} aria-hidden="true" /> Back to materials
      </Link>
      <div className="mt-7 grid gap-9 md:grid-cols-2">
        <div>
          <MaterialImage listing={activeImageItem} className="min-h-80 w-full rounded-3xl" iconSize={72} />
          {images.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {images.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-16 w-16 overflow-hidden rounded-xl border-2 transition ${
                    idx === selectedImageIdx ? "border-leaf" : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="eyebrow !text-leaf">{item.category}</span>
          <h1 className="mt-3 text-4xl font-black text-forest">{item.title}</h1>
          <p className="mt-4 leading-7 text-slate-600">{item.description}</p>
          <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
            <div className="text-2xl font-extrabold text-forest">
              {isFree ? "Free" : `৳${item.price}`}
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Quantity: {item.quantity} {item.unit}
            </p>
            <p className="text-sm text-slate-600">Condition: {item.condition}</p>
            {availableUntilLabel && (
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <Calendar size={15} aria-hidden="true" />
                <span>Available until {availableUntilLabel}</span>
              </p>
            )}
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <MapPin size={16} aria-hidden="true" />
              <span>{item.address || "Pickup location unspecified"}</span>
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm text-leaf">
              <Navigation size={15} aria-hidden="true" />
              {distanceKm !== null ? (
                <span>
                  {formatDistance(distanceKm)}
                  {userLocation ? ` from ${userLocation.label}` : ""}
                </span>
              ) : listingCoords ? (
                <span>
                  Pickup coordinates available.{" "}
                  <Link to="/nearby" className="font-semibold underline">
                    Set your location to check distance
                  </Link>
                </span>
              ) : (
                <span className="text-slate-500">Distance unavailable (pickup coordinates not provided)</span>
              )}
            </p>
            <p className="mt-4 text-sm text-slate-500">Seller: {item.seller_name || "ReSource seller"}</p>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => toggleItem(item)}
                aria-pressed={saved}
                className={`btn-outline !px-4 !py-2 text-xs ${
                  saved ? "!border-leaf/40 !bg-emerald-50 !text-forest" : ""
                }`}
              >
                <Heart size={14} className={saved ? "fill-leaf text-leaf" : ""} aria-hidden="true" />
                <span>{saved ? "Saved in wishlist" : "Save to wishlist"}</span>
              </button>

              {firebaseUser && !ownListing && (
                <button
                  type="button"
                  onClick={() => qtyInputRef.current?.focus()}
                  className="btn-outline !px-4 !py-2 text-xs"
                >
                  <MessageSquare size={14} className="text-leaf" aria-hidden="true" />
                  <span>Request to message seller</span>
                </button>
              )}

              {ownListing && (
                <>
                  <Link to={`/listings/${item.id}/edit`} className="btn-outline !px-4 !py-2 text-xs">
                    <Edit3 size={14} className="text-leaf" aria-hidden="true" />
                    <span>Edit listing</span>
                  </Link>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="btn-outline !px-4 !py-2 text-xs text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Delete listing</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs">
                      <span className="font-semibold text-rose-900">Delete permanently?</span>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDeleteListing}
                        className="rounded-lg bg-rose-700 px-3 py-1 font-bold text-white hover:bg-rose-800 disabled:opacity-50"
                      >
                        {deleting ? "Deleting…" : "Confirm delete"}
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => setConfirmDelete(false)}
                        className="btn-outline !px-2.5 !py-1 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {deleteError && (
              <p className="notice mt-3 text-xs" role="alert">
                {deleteError}
              </p>
            )}
          </div>

          <section
            className="mt-6 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm"
            aria-labelledby="request-material-heading"
          >
            <h2 id="request-material-heading" className="text-lg font-extrabold text-forest">
              Request this material
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Submitting a request starts a direct conversation with the seller. Pay and pick up directly in person — no online payments or middlemen.
            </p>

            {!firebaseUser ? (
              <div className="mt-4 rounded-xl bg-sand/60 p-4 text-sm text-slate-700">
                <p>Sign in to submit a material request, message the seller, or propose a price.</p>
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="btn-primary mt-3 !px-4 !py-2 text-xs"
                >
                  Sign in to request material
                </Link>
              </div>
            ) : ownListing ? (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-forest">
                <p className="font-semibold">This is your listing.</p>
                <p className="mt-1 text-xs text-slate-600">
                  Review incoming buyer requests and counter-offers in your Requests workspace.
                </p>
                <Link to="/requests" className="btn-outline mt-3 !px-4 !py-2 text-xs">
                  <ClipboardList size={14} aria-hidden="true" />
                  <span>View incoming requests</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="mt-4 space-y-4" noValidate>
                <div>
                  <label htmlFor="request-quantity" className="block text-sm font-semibold text-slate-700">
                    Requested quantity ({item.unit})
                  </label>
                  <input
                    ref={qtyInputRef}
                    id="request-quantity"
                    type="number"
                    min="0.001"
                    step="0.001"
                    max={item.quantity}
                    className="field mt-1.5 text-sm"
                    value={requestedQuantity}
                    onChange={e => {
                      setRequestedQuantity(e.target.value);
                      if (fieldErrors.requestedQuantity) {
                        setFieldErrors(prev => ({ ...prev, requestedQuantity: undefined }));
                      }
                      if (requestError) setRequestError("");
                    }}
                    aria-invalid={Boolean(fieldErrors.requestedQuantity)}
                    aria-describedby={fieldErrors.requestedQuantity ? "req-qty-error" : undefined}
                    required
                  />
                  {fieldErrors.requestedQuantity && (
                    <p id="req-qty-error" className="mt-1 text-xs font-medium text-orange-800" role="alert">
                      {fieldErrors.requestedQuantity}
                    </p>
                  )}
                </div>

                {!isFree && (
                  <div className="rounded-xl border border-slate-200 bg-sand/40 p-3.5">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={includeOffer}
                        onChange={e => {
                          setIncludeOffer(e.target.checked);
                          if (!e.target.checked && fieldErrors.offeredPrice) {
                            setFieldErrors(prev => ({ ...prev, offeredPrice: undefined }));
                          }
                        }}
                      />
                      <span>Propose a price offer (optional)</span>
                    </label>

                    {includeOffer && (
                      <div className="mt-3">
                        <label htmlFor="initial-offer-price" className="block text-xs font-semibold text-slate-700">
                          Offered unit price (৳)
                        </label>
                        <input
                          id="initial-offer-price"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder={`Listed at ৳${item.price}`}
                          className="field mt-1 text-sm"
                          value={offeredPrice}
                          onChange={e => {
                            setOfferedPrice(e.target.value);
                            if (fieldErrors.offeredPrice) {
                              setFieldErrors(prev => ({ ...prev, offeredPrice: undefined }));
                            }
                          }}
                          aria-invalid={Boolean(fieldErrors.offeredPrice)}
                        />
                        {fieldErrors.offeredPrice && (
                          <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                            {fieldErrors.offeredPrice}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="request-message" className="block text-sm font-semibold text-slate-700">
                    Initial message to seller <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="request-message"
                    rows={2}
                    maxLength={1000}
                    placeholder="Ask about pickup time, loading access, or material condition…"
                    className="field mt-1.5 text-sm"
                    value={message}
                    onChange={e => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) setFieldErrors(prev => ({ ...prev, message: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.message)}
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                {requestError && (
                  <p className="notice text-xs" role="alert">
                    {requestError}
                  </p>
                )}

                {requestSuccess && (
                  <div
                    className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
                    role="status"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 size={15} className="shrink-0 text-leaf" aria-hidden="true" />
                      <span>{requestSuccess}</span>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Link to="/requests" className="font-bold underline">
                        View &amp; negotiate in My Requests
                      </Link>
                      {createdConversationId && (
                        <Link
                          to={`/messages?conversationId=${encodeURIComponent(createdConversationId)}`}
                          className="font-bold underline"
                        >
                          Open conversation
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                <button type="submit" disabled={submitting} className="btn-primary w-full justify-center">
                  <Send size={15} aria-hidden="true" />
                  <span>{submitting ? "Sending request…" : "Send request"}</span>
                </button>
              </form>
            )}
          </section>
        </div>
      </div>

      <ListingReviewsSection
        listingId={item.id}
        sellerName={item.seller_name}
        ownListing={ownListing}
      />
    </div>
  );
}
