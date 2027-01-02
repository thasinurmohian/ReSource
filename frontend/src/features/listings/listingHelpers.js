import { parseCoordinate } from "./locationHelpers.js";

export const LISTING_CATEGORIES = [
  "Bricks",
  "Cement",
  "Steel",
  "Timber",
  "Tiles",
  "Sand",
  "Aggregate",
  "Doors and windows",
  "Other"
];

export const LISTING_CONDITIONS = [
  "New",
  "Like new",
  "Good",
  "Used",
  "Needs repair"
];

export const DEFAULT_PAGE_SIZE = 9;

export function isValidHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function extractListingImages(listing) {
  if (!listing || typeof listing !== "object") return [];
  const raw = listing.imageUrls ?? listing.image_urls ?? listing.images;
  if (!Array.isArray(raw)) return [];

  return raw
    .map(entry => {
      if (typeof entry === "string") return entry.trim();
      if (entry && typeof entry === "object") {
        return String(entry.url ?? entry.image_url ?? entry.imageUrl ?? "").trim();
      }
      return "";
    })
    .filter(isValidHttpUrl);
}

export function parseImageUrlsText(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { urls: [], invalidUrls: [] };
  }

  const lines = text
    .split(/\r?\n|,/)
    .map(item => item.trim())
    .filter(Boolean);

  const urls = [];
  const invalidUrls = [];
  for (const item of lines) {
    if (isValidHttpUrl(item) && item.length <= 500) {
      urls.push(item);
    } else {
      invalidUrls.push(item);
    }
  }

  return { urls, invalidUrls };
}

export function validateListingForm(form) {
  const errors = {};
  const title = typeof form.title === "string" ? form.title.trim() : "";
  const description = typeof form.description === "string" ? form.description.trim() : "";
  const unit = typeof form.unit === "string" ? form.unit.trim() : "";
  const address = typeof form.address === "string" ? form.address.trim() : "";
  const isFree = Boolean(form.isFree);
  const quantityNum = Number(form.quantity);
  const priceNum = isFree ? 0 : Number(form.price);

  if (!title || title.length > 160) {
    errors.title = "Material name is required and must be 160 characters or fewer.";
  }
  if (!description || description.length > 5000) {
    errors.description = "Description is required and must be 5000 characters or fewer.";
  }
  if (!LISTING_CATEGORIES.includes(form.category)) {
    errors.category = "Select a valid material category.";
  }
  if (!LISTING_CONDITIONS.includes(form.condition)) {
    errors.condition = "Select a valid material condition.";
  }
  if (!Number.isFinite(quantityNum) || quantityNum < 0.001) {
    errors.quantity = "Quantity must be at least 0.001.";
  }
  if (!unit || unit.length > 50) {
    errors.unit = "Unit is required and must be 50 characters or fewer.";
  }
  if (!isFree && (!Number.isFinite(priceNum) || priceNum < 0)) {
    errors.price = "Price must be a non-negative number.";
  }
  if (address.length > 500) {
    errors.address = "Pickup address must be 500 characters or fewer.";
  }

  const rawLat = typeof form.latitude === "string" ? form.latitude.trim() : form.latitude;
  const rawLng = typeof form.longitude === "string" ? form.longitude.trim() : form.longitude;
  const hasLatInput = rawLat !== "" && rawLat !== null && rawLat !== undefined;
  const hasLngInput = rawLng !== "" && rawLng !== null && rawLng !== undefined;

  let latitude = null;
  let longitude = null;
  if (hasLatInput || hasLngInput) {
    latitude = parseCoordinate(rawLat, -90, 90);
    longitude = parseCoordinate(rawLng, -180, 180);
    if (latitude === null) {
      errors.latitude = "Enter a valid latitude between -90 and 90.";
    }
    if (longitude === null) {
      errors.longitude = "Enter a valid longitude between -180 and 180.";
    }
  }

  let availableUntil = null;
  const rawAvailableUntil = typeof form.availableUntil === "string" ? form.availableUntil.trim() : "";
  if (rawAvailableUntil) {
    const parsedDate = new Date(rawAvailableUntil);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.availableUntil = "Enter a valid availability date.";
    } else {
      availableUntil = rawAvailableUntil;
    }
  }

  const { urls: imageUrls, invalidUrls } = parseImageUrlsText(form.imageUrlsText || "");
  if (invalidUrls.length > 0) {
    errors.imageUrlsText = "Each image URL must start with http:// or https:// (max 500 chars).";
  }

  const payload = {
    title,
    description,
    category: form.category,
    condition: form.condition,
    quantity: quantityNum,
    unit,
    isFree,
    price: isFree ? 0 : priceNum,
    address: address || null,
    ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
    ...(availableUntil ? { availableUntil } : {}),
    ...(imageUrls.length > 0 ? { imageUrls } : {})
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    payload
  };
}

export function buildListingsQueryString({
  q = "",
  category = "",
  condition = "",
  freeOnly = false,
  minPrice = "",
  maxPrice = ""
} = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category) params.set("category", category);
  if (condition) params.set("condition", condition);
  if (freeOnly) params.set("free", "true");
  if (minPrice !== "" && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0) {
    params.set("minPrice", String(Number(minPrice)));
  }
  if (maxPrice !== "" && Number.isFinite(Number(maxPrice)) && Number(maxPrice) >= 0) {
    params.set("maxPrice", String(Number(maxPrice)));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

export function filterListingsClientSide(
  items,
  { q = "", category = "", condition = "", freeOnly = false, minPrice = "", maxPrice = "" } = {}
) {
  const safeItems = Array.isArray(items) ? items : [];
  const queryLower = q.trim().toLowerCase();
  const minVal = minPrice !== "" && Number.isFinite(Number(minPrice)) ? Number(minPrice) : null;
  const maxVal = maxPrice !== "" && Number.isFinite(Number(maxPrice)) ? Number(maxPrice) : null;

  return safeItems.filter(item => {
    if (!item || typeof item !== "object") return false;
    const isFree = Boolean(item.is_free || item.isFree);
    const price = isFree ? 0 : Number(item.price ?? 0);

    if (queryLower) {
      const haystack = `${item.title || ""} ${item.description || ""} ${item.category || ""} ${item.address || ""}`.toLowerCase();
      if (!haystack.includes(queryLower)) return false;
    }
    if (category && item.category !== category) return false;
    if (condition && item.condition !== condition) return false;
    if (freeOnly && !isFree) return false;
    if (minVal !== null && price < minVal) return false;
    if (maxVal !== null && price > maxVal) return false;
    return true;
  });
}

export function paginateItems(items, page = 1, pageSize = DEFAULT_PAGE_SIZE) {
  const safeItems = Array.isArray(items) ? items : [];
  const totalItems = safeItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (currentPage - 1) * pageSize;

  return {
    pageItems: safeItems.slice(startIndex, startIndex + pageSize),
    totalItems,
    totalPages,
    currentPage
  };
}
