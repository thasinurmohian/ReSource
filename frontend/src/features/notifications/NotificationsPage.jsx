import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  countUnreadNotifications,
  getNotificationErrorMessage,
  normalizeNotification
} from "./notificationHelpers.js";

function formatDate(value) {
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

export default function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setActionError("");
    try {
      const token = await firebaseUser.getIdToken();
      const data = await apiRequest("/notifications", { token });
      const list = Array.isArray(data) ? data : data?.data || [];
      setNotifications(list.map(normalizeNotification).filter(Boolean));
    } catch (err) {
      setError(getNotificationErrorMessage(err));
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(() => countUnreadNotifications(notifications), [notifications]);

  async function handleMarkRead(id) {
    if (!firebaseUser) return;
    setActionError("");
    try {
      const token = await firebaseUser.getIdToken();
      await apiRequest(`/notifications/${id}/read`, { method: "PATCH", token });
      setNotifications(prev =>
        prev.map(item =>
          item.id === id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
        )
      );
    } catch (err) {
      setActionError(getNotificationErrorMessage(err));
    }
  }

  async function handleMarkAllRead() {
    if (!firebaseUser || unreadCount === 0) return;
    setActionError("");
    setMarkingAll(true);
    try {
      const token = await firebaseUser.getIdToken();
      await apiRequest("/notifications/read-all", { method: "PATCH", token });
      const now = new Date().toISOString();
      setNotifications(prev => prev.map(item => ({ ...item, isRead: true, readAt: item.readAt || now })));
    } catch (err) {
      setActionError(getNotificationErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="container-shell max-w-4xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Activity</p>
          <h1 className="section-title">Notifications</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Updates for buyer requests, seller decisions, price offers, and direct messages.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="btn-primary !px-4 !py-2 text-xs sm:text-sm"
            >
              <CheckCheck size={16} aria-hidden="true" />
              <span>{markingAll ? "Marking…" : `Mark all read (${unreadCount})`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadNotifications}
            disabled={loading}
            className="btn-outline !px-4 !py-2 text-xs sm:text-sm"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
            <span>{loading ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="notice mt-6 text-xs" role="alert">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading notifications…
        </div>
      ) : error ? (
        <div className="notice mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <p className="font-semibold">{error}</p>
            <p className="mt-1 text-xs">
              Verify the backend server and <code>/api/notifications</code> endpoint are available.
            </p>
          </div>
          <button type="button" onClick={loadNotifications} className="btn-outline self-start !px-4 !py-2 text-xs sm:self-auto">
            Try again
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <Bell className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">No notifications yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            When you receive material requests, price offers, or messages, alerts will appear here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/requests" className="btn-outline">
              Go to requests
            </Link>
            <Link to="/materials" className="btn-primary">
              Browse materials
            </Link>
          </div>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {notifications.map(item => (
            <li
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:p-5 ${
                item.isRead
                  ? "border-slate-200 bg-white"
                  : "border-leaf/40 bg-emerald-50/50"
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.isRead && (
                    <span className="h-2.5 w-2.5 rounded-full bg-leaf" aria-label="Unread notification" />
                  )}
                  <h2 className="text-sm font-extrabold text-forest">{item.title}</h2>
                  {item.createdAt && (
                    <span className="text-xs text-slate-400">{formatDate(item.createdAt)}</span>
                  )}
                </div>
                {item.body && <p className="mt-1 text-sm text-slate-600">{item.body}</p>}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {item.linkTo && (
                  <Link to={item.linkTo} className="btn-outline !px-3 !py-1.5 text-xs">
                    Open
                  </Link>
                )}
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                    className="btn-primary !px-3 !py-1.5 text-xs"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
