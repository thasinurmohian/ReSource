import { useState } from "react";
import { ChevronDown, ChevronUp, Handshake, RefreshCw } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { getRequestErrorMessage, normalizeOffer, validateOfferForm } from "./requestHelpers.js";

function formatTimestamp(value) {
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

export default function OfferNegotiationPanel({ request, roleView, onOfferSubmitted }) {
  const { firebaseUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);

  const [offeredPrice, setOfferedPrice] = useState("");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadOffers() {
    if (!firebaseUser) return;
    setLoading(true);
    setLoadError("");
    try {
      const token = await firebaseUser.getIdToken();
      const data = await apiRequest(`/requests/${request.id}/offers`, { token });
      const list = Array.isArray(data) ? data : data?.data || [];
      setOffers(list.map(normalizeOffer).filter(Boolean));
      setHasLoaded(true);
    } catch (err) {
      setLoadError(getRequestErrorMessage(err, "offer history"));
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !hasLoaded && !loading) {
      loadOffers();
    }
  }

  async function handleSubmitOffer(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");

    const validation = validateOfferForm({ offeredPrice, note });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    if (!firebaseUser) {
      setSubmitError("You must be signed in to submit an offer.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await firebaseUser.getIdToken();
      const created = await apiRequest(`/requests/${request.id}/offers`, {
        method: "POST",
        token,
        body: validation.cleaned
      });
      const normalized = normalizeOffer(created) || {
        id: Date.now(),
        offeredPrice: validation.cleaned.offeredPrice,
        note: validation.cleaned.note,
        senderName: roleView === "seller" ? "You (Seller)" : "You (Buyer)",
        createdAt: new Date().toISOString()
      };
      setOffers(prev => [...prev, normalized]);
      setOfferedPrice("");
      setNote("");
      setFieldErrors({});
      setSubmitSuccess(
        roleView === "seller" ? "Counter-offer sent to buyer." : "Price offer sent to seller."
      );
      onOfferSubmitted?.(request.id, normalized.offeredPrice);
    } catch (err) {
      setSubmitError(getRequestErrorMessage(err, "price offer"));
    } finally {
      setSubmitting(false);
    }
  }

  const canNegotiate = request.status === "pending" && !request.listingIsFree;
  const latestOffer = offers.length > 0 ? offers[offers.length - 1] : null;
  const activeOfferPrice = latestOffer?.offeredPrice ?? request.latestOfferPrice;

  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={open}
          aria-controls={`offer-panel-${request.id}`}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-forest transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <Handshake size={14} className="text-leaf" aria-hidden="true" />
          <span>{roleView === "seller" ? "Counter-offer & offer history" : "Negotiate price & offer history"}</span>
          {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </button>

        {activeOfferPrice !== null && activeOfferPrice !== undefined && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
            Latest offer: ৳{activeOfferPrice}
          </span>
        )}
      </div>

      {open && (
        <div
          id={`offer-panel-${request.id}`}
          className="mt-3 rounded-2xl border border-slate-200 bg-sand/40 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Offer History
            </h3>
            <button
              type="button"
              onClick={loadOffers}
              disabled={loading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-leaf hover:underline disabled:opacity-50"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <p className="mt-3 text-xs text-slate-500">Loading offer history…</p>
          ) : loadError ? (
            <div className="notice mt-3 text-xs" role="alert">
              {loadError}
            </div>
          ) : offers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No price offers submitted yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {offers.map(offer => (
                <li
                  key={offer.id}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-forest">{offer.senderName}</span>{" "}
                    <span className="font-extrabold text-leaf">offered ৳{offer.offeredPrice}</span>
                    {offer.note && <p className="mt-0.5 break-words text-slate-600">{offer.note}</p>}
                  </div>
                  {offer.createdAt && (
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatTimestamp(offer.createdAt)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {request.listingIsFree ? (
            <p className="mt-3 text-xs text-slate-600">
              This listing is offered for free — no price negotiation needed.
            </p>
          ) : !canNegotiate ? (
            <p className="mt-3 text-xs text-slate-500">
              Negotiation is closed because this request is {request.status}.
            </p>
          ) : (
            <form onSubmit={handleSubmitOffer} className="mt-4 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2" noValidate>
              <div>
                <label htmlFor={`offer-price-${request.id}`} className="block text-xs font-semibold text-slate-700">
                  {roleView === "seller" ? "Counter-offer price (৳)" : "Your price offer (৳)"}
                </label>
                <input
                  id={`offer-price-${request.id}`}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 420"
                  className="field mt-1 text-sm"
                  value={offeredPrice}
                  onChange={e => {
                    setOfferedPrice(e.target.value);
                    if (fieldErrors.offeredPrice) setFieldErrors(prev => ({ ...prev, offeredPrice: undefined }));
                    if (submitError) setSubmitError("");
                  }}
                  aria-invalid={Boolean(fieldErrors.offeredPrice)}
                  aria-describedby={fieldErrors.offeredPrice ? `offer-price-err-${request.id}` : undefined}
                />
                {fieldErrors.offeredPrice && (
                  <p id={`offer-price-err-${request.id}`} className="mt-1 text-xs font-medium text-orange-800" role="alert">
                    {fieldErrors.offeredPrice}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor={`offer-note-${request.id}`} className="block text-xs font-semibold text-slate-700">
                  Note <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id={`offer-note-${request.id}`}
                  type="text"
                  maxLength={500}
                  placeholder="Pickup timing or bundle note"
                  className="field mt-1 text-sm"
                  value={note}
                  onChange={e => {
                    setNote(e.target.value);
                    if (fieldErrors.note) setFieldErrors(prev => ({ ...prev, note: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.note)}
                />
                {fieldErrors.note && (
                  <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                    {fieldErrors.note}
                  </p>
                )}
              </div>

              {submitError && (
                <p className="notice sm:col-span-2 text-xs" role="alert">
                  {submitError}
                </p>
              )}
              {submitSuccess && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 sm:col-span-2" role="status">
                  {submitSuccess}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                <span className="text-[11px] text-slate-500">
                  Payment is arranged directly in person at pickup — no online payment.
                </span>
                <button type="submit" disabled={submitting} className="btn-primary !px-4 !py-2 text-xs">
                  {submitting ? "Sending…" : roleView === "seller" ? "Send counter-offer" : "Send offer"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
