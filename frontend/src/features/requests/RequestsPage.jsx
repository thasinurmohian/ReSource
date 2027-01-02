import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ClipboardList, MessageSquare, RefreshCw, Search, X } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import OfferNegotiationPanel from "./OfferNegotiationPanel.jsx";
import {
  NEGOTIABLE_REQUEST_STATUSES,
  getRequestErrorMessage,
  getRequestStatusMeta,
  splitRequestsByRole
} from "./requestHelpers.js";

export default function RequestsPage() {
  const { firebaseUser, profile } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState(() =>
    profile?.role === "seller" ? "incoming" : "sent"
  );

  const [pendingConfirm, setPendingConfirm] = useState(null); // { id, status }
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState("");

  const loadRequests = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const token = await firebaseUser.getIdToken();
      const data = await apiRequest("/requests/mine", { token });
      const list = Array.isArray(data) ? data : data?.data || [];
      setRequests(list);
    } catch (err) {
      setError(getRequestErrorMessage(err, "material requests"));
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const { buyerRequests, sellerRequests } = useMemo(
    () => splitRequestsByRole(requests, profile),
    [requests, profile]
  );

  async function handleStatusChange(requestId, nextStatus) {
    if (!firebaseUser) return;
    setActionError("");
    setUpdatingId(requestId);
    try {
      const token = await firebaseUser.getIdToken();
      await apiRequest(`/requests/${requestId}/status`, {
        method: "PATCH",
        token,
        body: { status: nextStatus }
      });
      setRequests(prev =>
        prev.map(item => (item.id === requestId ? { ...item, status: nextStatus } : item))
      );
      setPendingConfirm(null);
    } catch (err) {
      setActionError(getRequestErrorMessage(err, "request status update"));
    } finally {
      setUpdatingId(null);
    }
  }

  function handleOfferUpdated(requestId, updates) {
    setRequests(prev =>
      prev.map(item => {
        if (item.id !== requestId) return item;
        return {
          ...item,
          ...(updates.status ? { status: updates.status } : {}),
          ...(updates.latestOfferPrice !== undefined
            ? { latest_offered_price: updates.latestOfferPrice, latestOfferPrice: updates.latestOfferPrice }
            : {})
        };
      })
    );
  }

  const visibleRequests = activeTab === "incoming" ? sellerRequests : buyerRequests;

  return (
    <div className="container-shell max-w-5xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Requests &amp; Negotiation</p>
          <h1 className="section-title">Material requests</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Track your material requests, respond to buyers, and agree on prices before in-person pickup.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={loading}
          className="btn-outline self-start sm:self-auto"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
          <span>{loading ? "Refreshing…" : "Refresh"}</span>
        </button>
      </div>

      <div
        className="mt-6 inline-flex flex-wrap rounded-2xl border border-emerald-950/10 bg-white p-1 shadow-sm"
        role="tablist"
        aria-label="Request view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "sent"}
          onClick={() => {
            setActiveTab("sent");
            setPendingConfirm(null);
          }}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
            activeTab === "sent" ? "bg-forest text-white" : "text-slate-600 hover:text-forest"
          }`}
        >
          Sent requests ({buyerRequests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "incoming"}
          onClick={() => {
            setActiveTab("incoming");
            setPendingConfirm(null);
          }}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
            activeTab === "incoming" ? "bg-forest text-white" : "text-slate-600 hover:text-forest"
          }`}
        >
          Incoming seller requests ({sellerRequests.length})
        </button>
      </div>

      {actionError && (
        <div className="notice mt-6" role="alert">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading material requests…
        </div>
      ) : error ? (
        <div className="notice mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <p className="font-semibold">{error}</p>
            <p className="mt-1 text-xs">
              Verify the backend server and <code>/api/requests/mine</code> endpoint are running.
            </p>
          </div>
          <button type="button" onClick={loadRequests} className="btn-outline self-start !px-4 !py-2 text-xs sm:self-auto">
            Try again
          </button>
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <ClipboardList className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">
            {activeTab === "incoming"
              ? "No incoming buyer requests yet"
              : "You have not sent any material requests yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            {activeTab === "incoming"
              ? "When buyers request one of your published materials, their requests and price offers will appear here."
              : "Browse surplus construction materials and submit a request or price offer directly to a seller."}
          </p>
          <Link to="/materials" className="btn-primary mt-5">
            <Search size={16} aria-hidden="true" />
            <span>Browse materials</span>
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {visibleRequests.map(req => {
            const statusMeta = getRequestStatusMeta(req.status);
            const isSellerTab = activeTab === "incoming";
            const isActiveNegotiation = NEGOTIABLE_REQUEST_STATUSES.includes(req.status);
            const isConfirming = pendingConfirm?.id === req.id;
            const isBusy = updatingId === req.id;
            const convoLink = req.conversationId
              ? `/messages?conversationId=${encodeURIComponent(req.conversationId)}`
              : "/messages";

            return (
              <article
                key={req.id}
                className="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs text-slate-500">
                        Request #{req.id}
                      </span>
                    </div>

                    <h2 className="mt-2 text-lg font-extrabold text-forest">
                      {req.listingId ? (
                        <Link to={`/materials/${req.listingId}`} className="hover:underline">
                          {req.listingTitle}
                        </Link>
                      ) : (
                        req.listingTitle
                      )}
                    </h2>

                    <p className="mt-1 text-sm text-slate-600">
                      Requested quantity:{" "}
                      <strong className="text-slate-800">
                        {req.requestedQuantity} {req.listingUnit}
                      </strong>
                      {req.listingIsFree ? (
                        <span className="ml-2 text-leaf font-semibold">(Free listing)</span>
                      ) : req.listingPrice !== null ? (
                        <span className="ml-2 text-slate-500">(Listed at ৳{req.listingPrice})</span>
                      ) : null}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {isSellerTab ? `Buyer: ${req.buyerName}` : `Seller: ${req.sellerName}`}
                      {(req.conversationId || req.listingId) && (
                        <>
                          {" · "}
                          <Link
                            to={convoLink}
                            className="inline-flex items-center gap-1 font-semibold text-leaf hover:underline"
                          >
                            <MessageSquare size={12} aria-hidden="true" />
                            <span>Open conversation</span>
                          </Link>
                        </>
                      )}
                    </p>

                    {req.message && (
                      <p className="mt-3 rounded-2xl bg-sand/60 p-3 text-sm text-slate-700">
                        {req.message}
                      </p>
                    )}
                  </div>

                  {isActiveNegotiation && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isConfirming ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs">
                          <span className="font-semibold text-orange-900">
                            Confirm {pendingConfirm.status}?
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(req.id, pendingConfirm.status)}
                            className="btn-primary !px-3 !py-1.5 text-xs"
                          >
                            {isBusy ? "Saving…" : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPendingConfirm(null)}
                            className="btn-outline !px-3 !py-1.5 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : isSellerTab ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setPendingConfirm({ id: req.id, status: "accepted" })}
                            className="btn-primary !px-3.5 !py-2 text-xs"
                          >
                            <Check size={14} aria-hidden="true" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingConfirm({ id: req.id, status: "rejected" })}
                            className="btn-outline !px-3.5 !py-2 text-xs text-rose-700 hover:bg-rose-50"
                          >
                            <X size={14} aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingConfirm({ id: req.id, status: "cancelled" })}
                          className="btn-outline !px-3.5 !py-2 text-xs"
                        >
                          <X size={14} aria-hidden="true" />
                          <span>Cancel request</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <OfferNegotiationPanel
                  request={req}
                  roleView={isSellerTab ? "seller" : "buyer"}
                  onOfferUpdated={handleOfferUpdated}
                />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
