export const WISHLIST_STORAGE_PREFIX = "resource.wishlist.v1";

export function getWishlistStorageKey(userKey = "guest") {
  const cleanKey = String(userKey || "guest").trim() || "guest";
  return `${WISHLIST_STORAGE_PREFIX}.${cleanKey}`;
}

export function normalizeWishlistItem(listing) {
  if (!listing || typeof listing !== "object" || listing.id === null || listing.id === undefined) {
    return null;
  }
  return {
    id: listing.id,
    title: listing.title || "Untitled material",
    description: listing.description || "",
    category: listing.category || "Other",
    condition: listing.condition || "",
    price: listing.price ?? 0,
    is_free: Boolean(listing.is_free ?? listing.isFree),
    address: listing.address || "",
    latitude: listing.latitude ?? listing.lat ?? null,
    longitude: listing.longitude ?? listing.lng ?? null,
    seller_id: listing.seller_id ?? listing.sellerId ?? null,
    seller_name: listing.seller_name ?? listing.sellerName ?? "",
    imageUrls: Array.isArray(listing.imageUrls ?? listing.image_urls)
      ? (listing.imageUrls ?? listing.image_urls)
      : [],
    savedAt: listing.savedAt || new Date().toISOString()
  };
}

export function loadWishlist(userKey = "guest") {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getWishlistStorageKey(userKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeWishlistItem).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveWishlist(items, userKey = "guest") {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(getWishlistStorageKey(userKey), JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function isWishlisted(items, listingId) {
  if (!Array.isArray(items) || listingId === null || listingId === undefined) return false;
  return items.some(item => String(item.id) === String(listingId));
}

export function toggleWishlistItem(items, listing) {
  const safeItems = Array.isArray(items) ? items : [];
  const normalized = normalizeWishlistItem(listing);
  if (!normalized) return safeItems;

  if (isWishlisted(safeItems, normalized.id)) {
    return safeItems.filter(item => String(item.id) !== String(normalized.id));
  }
  return [normalized, ...safeItems];
}

export function removeWishlistItem(items, listingId) {
  const safeItems = Array.isArray(items) ? items : [];
  return safeItems.filter(item => String(item.id) !== String(listingId));
}
