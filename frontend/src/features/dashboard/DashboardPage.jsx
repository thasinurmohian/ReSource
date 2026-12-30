import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  ClipboardList,
  Heart,
  History,
  MessageSquare,
  Package,
  PlusCircle,
  RefreshCw,
  User
} from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { getRoleLabel, normalizeProfile } from "../profile/profileHelpers.js";
import { useWishlist } from "../wishlist/WishlistContext.jsx";
import { countUnreadNotifications, getNotificationErrorMessage, normalizeNotification } from "../notifications/notificationHelpers.js";
import { getRequestErrorMessage } from "../requests/requestHelpers.js";
import { computeRequestStats, extractCompletedExchanges, filterSellerListings } from "./dashboardHelpers.js";

export default function DashboardPage() {
  const { firebaseUser, profile, profileError } = useAuth();
  const { count: wishlistCount } = useWishlist();

  const [loading, setLoading] = useState(true);
  const [requestsState, setRequestsState] = useState({ status: "idle", data: [], error: "" });
  const [listingsState, setListingsState] = useState({ status: "idle", data: [], error: "" });
  const [notificationsState, setNotificationsState] = useState({ status: "idle", data: [], error: "" });

  const loadDashboard = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const [reqResult, listResult, notifResult] = await Promise.allSettled([
        apiRequest("/requests/mine", { token }),
        apiRequest("/listings"),
        apiRequest("/notifications", { token })
      ]);

      if (reqResult.status === "fulfilled") {
        const list = Array.isArray(reqResult.value) ? reqResult.value : reqResult.value?.data || [];
        setRequestsState({ status: "ok", data: list, error: "" });
      } else {
        setRequestsState({
          status: "error",
          data: [],
          error: getRequestErrorMessage(reqResult.reason, "material requests")
        });
      }

      if (listResult.status === "fulfilled") {
        const list = Array.isArray(listResult.value) ? listResult.value : listResult.value?.data || [];
        setListingsState({ status: "ok", data: list, error: "" });
      } else {
        setListingsState({
          status: "error",
          data: [],
          error: listResult.reason?.message || "Could not load listings."
        });
      }

      if (notifResult.status === "fulfilled") {
        const list = Array.isArray(notifResult.value) ? notifResult.value : notifResult.value?.data || [];
        setNotificationsState({
          status: "ok",
          data: list.map(normalizeNotification).filter(Boolean),
          error: ""
        });
      } else {
        setNotificationsState({
          status: "error",
          data: [],
          error: getNotificationErrorMessage(notifResult.reason)
        });
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const normalized = normalizeProfile(profile, firebaseUser);
  const role = normalized.role || "buyer";
  const isSeller = ["seller", "both"].includes(role);
  const isBuyer = ["buyer", "both"].includes(role) || !isSeller;

  const stats = useMemo(
    () => computeRequestStats(requestsState.data, profile),
    [requestsState.data, profile]
  );
  const ownListings = useMemo(
    () => filterSellerListings(listingsState.data, profile),
    [listingsState.data, profile]
  );
  const completedExchanges = useMemo(
    () => extractCompletedExchanges(requestsState.data, profile),
    [requestsState.data, profile]
  );
  const unreadNotifs = useMemo(
    () => countUnreadNotifications(notificationsState.data),
    [notificationsState.data]
  );

  return (
    <div className="container-shell max-w-6xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Workspace Overview</p>
          <h1 className="section-title">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Signed in as{" "}
            <strong className="text-forest">
              {normalized.displayName || firebaseUser?.displayName || firebaseUser?.email}
            </strong>{" "}
            · Role: <span className="font-semibold text-leaf">{getRoleLabel(normalized.role)}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/profile" className="btn-outline !px-4 !py-2 text-xs sm:text-sm">
            <User size={15} aria-hidden="true" />
            <span>Profile</span>
          </Link>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="btn-outline !px-4 !py-2 text-xs sm:text-sm"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            <span>{loading ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {profileError && (
        <div className="notice mt-6 text-sm" role="alert">
          {profileError}
        </div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/wishlist" className="feature-card hover:border-leaf/40">
          <div className="flex items-center justify-between text-leaf">
            <span className="text-xs font-extrabold uppercase tracking-wider">Wishlist</span>
            <Heart size={18} aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-black text-forest">{wishlistCount}</p>
          <p className="mt-1 text-xs text-slate-500">Saved materials in this browser</p>
        </Link>

        <Link to="/notifications" className="feature-card hover:border-leaf/40">
          <div className="flex items-center justify-between text-leaf">
            <span className="text-xs font-extrabold uppercase tracking-wider">Notifications</span>
            <Bell size={18} aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-black text-forest">
            {notificationsState.status === "ok" ? unreadNotifs : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {notificationsState.status === "ok"
              ? `${notificationsState.data.length} total alert(s)`
              : "Backend endpoint unavailable"}
          </p>
        </Link>

        <Link to="/transactions" className="feature-card hover:border-leaf/40">
          <div className="flex items-center justify-between text-leaf">
            <span className="text-xs font-extrabold uppercase tracking-wider">Exchanges</span>
            <History size={18} aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-black text-forest">
            {requestsState.status === "ok" ? completedExchanges.length : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {requestsState.status === "ok"
              ? "Completed material exchanges"
              : "Requires /api/requests/mine"}
          </p>
        </Link>

        <Link to="/messages" className="feature-card hover:border-leaf/40">
          <div className="flex items-center justify-between text-leaf">
            <span className="text-xs font-extrabold uppercase tracking-wider">Messages</span>
            <MessageSquare size={18} aria-hidden="true" />
          </div>
          <p className="mt-3 text-lg font-black text-forest">Direct Chat</p>
          <p className="mt-1 text-xs text-slate-500">Coordinate pickup with buyers &amp; sellers</p>
        </Link>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {isBuyer && (
          <section className="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm" aria-labelledby="buyer-dash-heading">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow !text-leaf">Buyer Activity</p>
                <h2 id="buyer-dash-heading" className="mt-1 text-xl font-black text-forest">
                  Submitted requests &amp; saved items
                </h2>
              </div>
              <ClipboardList className="text-leaf" size={22} aria-hidden="true" />
            </div>

            {requestsState.status === "error" ? (
              <div className="notice mt-4 text-xs" role="alert">
                {requestsState.error}
              </div>
            ) : (
              <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-sand/60 p-3">
                  <dt className="text-[11px] font-bold uppercase text-slate-500">Sent</dt>
                  <dd className="mt-1 text-2xl font-black text-forest">{stats.sentTotal}</dd>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3">
                  <dt className="text-[11px] font-bold uppercase text-amber-800">Pending</dt>
                  <dd className="mt-1 text-2xl font-black text-amber-900">{stats.sentPending}</dd>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-3">
                  <dt className="text-[11px] font-bold uppercase text-emerald-800">Accepted</dt>
                  <dd className="mt-1 text-2xl font-black text-forest">{stats.sentAccepted}</dd>
                </div>
              </dl>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/requests" className="btn-primary !px-4 !py-2 text-xs">
                Manage requests
              </Link>
              <Link to="/nearby" className="btn-outline !px-4 !py-2 text-xs">
                Find nearby (1 km)
              </Link>
              <Link to="/wishlist" className="btn-outline !px-4 !py-2 text-xs">
                Wishlist ({wishlistCount})
              </Link>
            </div>
          </section>
        )}

        <section className="rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm" aria-labelledby="seller-dash-heading">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow !text-leaf">Seller Workspace</p>
              <h2 id="seller-dash-heading" className="mt-1 text-xl font-black text-forest">
                Listings &amp; incoming requests
              </h2>
            </div>
            <Package className="text-leaf" size={22} aria-hidden="true" />
          </div>

          {!isSeller ? (
            <div className="mt-4 rounded-2xl bg-sand/60 p-4 text-sm text-slate-600">
              <p>
                Your account is currently set to <strong>Buyer</strong>. Switch your role to{" "}
                <strong>Seller</strong> or <strong>Buyer and seller</strong> to publish surplus materials.
              </p>
              <Link to="/profile" className="btn-primary mt-3 !px-4 !py-2 text-xs">
                Update role in profile
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-sand/60 p-3">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Listings</div>
                  <div className="mt-1 text-2xl font-black text-forest">
                    {listingsState.status === "ok" ? ownListings.length : "—"}
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3">
                  <div className="text-[11px] font-bold uppercase text-amber-800">Incoming</div>
                  <div className="mt-1 text-2xl font-black text-amber-900">
                    {requestsState.status === "ok" ? stats.incomingPending : "—"}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-3">
                  <div className="text-[11px] font-bold uppercase text-emerald-800">Accepted</div>
                  <div className="mt-1 text-2xl font-black text-forest">
                    {requestsState.status === "ok" ? stats.incomingAccepted : "—"}
                  </div>
                </div>
              </div>

              {listingsState.status === "error" && (
                <p className="notice mt-4 text-xs" role="alert">
                  {listingsState.error}
                </p>
              )}

              {ownListings.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {ownListings.slice(0, 3).map(listing => (
                    <li
                      key={listing.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs"
                    >
                      <Link to={`/materials/${listing.id}`} className="truncate font-bold text-forest hover:underline">
                        {listing.title}
                      </Link>
                      <span className="shrink-0 font-semibold text-leaf">
                        {listing.is_free || listing.isFree ? "Free" : `৳${listing.price}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/listings/new" className="btn-primary !px-4 !py-2 text-xs">
                  <PlusCircle size={14} aria-hidden="true" />
                  <span>Create listing</span>
                </Link>
                <Link to="/requests" className="btn-outline !px-4 !py-2 text-xs">
                  Incoming requests
                </Link>
                <Link to="/transactions" className="btn-outline !px-4 !py-2 text-xs">
                  Transaction history
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
