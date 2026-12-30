import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History, RefreshCw, ShieldCheck } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { getRequestErrorMessage } from "../requests/requestHelpers.js";
import { extractCompletedExchanges } from "./dashboardHelpers.js";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export default function TransactionsPage() {
  const { firebaseUser, profile } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadExchanges = useCallback(async () => {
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
      setError(getRequestErrorMessage(err, "transaction history"));
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadExchanges();
  }, [loadExchanges]);

  const completedExchanges = useMemo(
    () => extractCompletedExchanges(requests, profile),
    [requests, profile]
  );

  return (
    <div className="container-shell max-w-5xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Completed Exchanges</p>
          <h1 className="section-title">Transaction history</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Record of completed material pickups arranged directly between buyers and sellers.
          </p>
        </div>

        <button
          type="button"
          onClick={loadExchanges}
          disabled={loading}
          className="btn-outline self-start sm:self-auto"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} aria-hidden="true" />
          <span>{loading ? "Refreshing…" : "Refresh"}</span>
        </button>
      </div>

      <p className="mt-5 flex items-center gap-2 rounded-2xl border border-emerald-950/10 bg-white px-4 py-3 text-xs text-slate-600">
        <ShieldCheck size={16} className="shrink-0 text-leaf" aria-hidden="true" />
        <span>
          All ReSource exchanges are settled directly in person upon inspection — no online payments or middlemen.
        </span>
      </p>

      {loading ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading completed exchanges…
        </div>
      ) : error ? (
        <div className="notice mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <p className="font-semibold">{error}</p>
            <p className="mt-1 text-xs">
              Transaction history derives completed exchanges from <code>/api/requests/mine</code>.
            </p>
          </div>
          <button type="button" onClick={loadExchanges} className="btn-outline self-start !px-4 !py-2 text-xs sm:self-auto">
            Try again
          </button>
        </div>
      ) : completedExchanges.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <History className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">No completed material exchanges yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Once a material request reaches completed status after in-person pickup, it will appear in your history here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/requests" className="btn-outline">
              View active requests
            </Link>
            <Link to="/materials" className="btn-primary">
              Browse materials
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {completedExchanges.map(item => (
            <article
              key={`${item.roleInExchange}-${item.id}`}
              className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                    Completed
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {item.roleInExchange === "seller" ? "Sold by you" : "Purchased by you"}
                  </span>
                </div>

                <h2 className="mt-2 text-lg font-extrabold text-forest">
                  {item.listingId ? (
                    <Link to={`/materials/${item.listingId}`} className="hover:underline">
                      {item.listingTitle}
                    </Link>
                  ) : (
                    item.listingTitle
                  )}
                </h2>

                <p className="mt-1 text-sm text-slate-600">
                  Quantity: <strong>{item.requestedQuantity} {item.listingUnit}</strong> ·{" "}
                  {item.roleInExchange === "seller"
                    ? `Buyer: ${item.buyerName}`
                    : `Seller: ${item.sellerName}`}
                </p>
              </div>

              <div className="shrink-0 text-left sm:text-right">
                <div className="text-lg font-black text-forest">
                  {item.listingIsFree || item.agreedPrice === 0
                    ? "Free"
                    : item.agreedPrice !== null && item.agreedPrice !== undefined
                      ? `৳${item.agreedPrice}`
                      : "Price agreed in person"}
                </div>
                <p className="mt-1 text-xs text-slate-500">{formatDate(item.completedAt)}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
