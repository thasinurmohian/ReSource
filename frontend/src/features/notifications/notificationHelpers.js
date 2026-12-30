export function normalizeNotification(raw) {
  if (!raw || typeof raw !== "object") return null;
  let payload = raw.payload;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      payload = {};
    }
  }
  payload = payload && typeof payload === "object" ? payload : {};

  const type = String(raw.type || "update").toLowerCase();
  const readAt = raw.read_at ?? raw.readAt ?? null;

  let title = raw.title || payload.title;
  let body = raw.message || raw.body || payload.message || "";
  let linkTo = payload.linkTo || null;

  if (!title) {
    if (type.includes("message") || type.includes("chat")) {
      title = "New message";
      linkTo = linkTo || "/messages";
    } else if (type.includes("offer")) {
      title = "Price offer update";
      linkTo = linkTo || "/requests";
    } else if (type.includes("request")) {
      title = "Material request update";
      linkTo = linkTo || "/requests";
    } else if (type.includes("review")) {
      title = "New seller review";
      linkTo = linkTo || (payload.listingId ? `/materials/${payload.listingId}` : "/dashboard");
    } else {
      title = "Account notification";
    }
  }

  return {
    id: raw.id,
    type,
    title,
    body,
    linkTo,
    isRead: Boolean(raw.isRead ?? raw.is_read ?? readAt),
    readAt,
    createdAt: raw.created_at ?? raw.createdAt ?? null
  };
}

export function countUnreadNotifications(notifications) {
  if (!Array.isArray(notifications)) return 0;
  return notifications.filter(item => item && !item.isRead).length;
}

export function getNotificationErrorMessage(error) {
  if (!error) return "Could not load notifications.";
  if (error.code === "NETWORK_ERROR") {
    return "Unable to reach the ReSource server for notifications.";
  }
  if (error.status === 404 || error.status === 501) {
    return "Notifications endpoint (/api/notifications) is not available on the backend server yet.";
  }
  if (error.status === 401) {
    return "Please sign in again to view notifications.";
  }
  return error.message || "Could not load notifications.";
}
