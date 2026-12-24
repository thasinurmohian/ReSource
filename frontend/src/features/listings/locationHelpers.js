export const DEFAULT_RADIUS_KM = 1;
export const RADIUS_PRESETS_KM = [1, 2, 5, 10];
export const LOCATION_STORAGE_KEY = "resource.userLocation.v1";

export const MANUAL_LOCATION_PRESETS = [
  { id: "agrabad", label: "Agrabad, Chattogram", lat: 22.3257, lng: 91.8127 },
  { id: "gec", label: "GEC Circle, Chattogram", lat: 22.3591, lng: 91.8215 },
  { id: "dhanmondi", label: "Dhanmondi, Dhaka", lat: 23.7461, lng: 90.3742 },
  { id: "mirpur", label: "Mirpur 10, Dhaka", lat: 23.8069, lng: 90.3687 },
  { id: "uttara", label: "Uttara Sector 7, Dhaka", lat: 23.8759, lng: 90.3913 }
];

export function parseCoordinate(value, min, max) {
  if (value === null || value === undefined || typeof value === "boolean") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

export function extractListingCoordinates(listing) {
  if (!listing || typeof listing !== "object") return null;
  const rawLat = listing.latitude ?? listing.lat ?? listing.pickup_latitude ?? listing.pickupLatitude;
  const rawLng = listing.longitude ?? listing.lng ?? listing.pickup_longitude ?? listing.pickupLongitude;
  const lat = parseCoordinate(rawLat, -90, 90);
  const lng = parseCoordinate(rawLng, -180, 180);
  if (lat === null || lng === null) return null;
  return { lat, lng };
}

export function validateManualCoordinates(latInput, lngInput) {
  const errors = {};
  const lat = parseCoordinate(latInput, -90, 90);
  const lng = parseCoordinate(lngInput, -180, 180);

  if (lat === null) {
    errors.lat = "Enter a valid latitude between -90 and 90.";
  }
  if (lng === null) {
    errors.lng = "Enter a valid longitude between -180 and 180.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    lat,
    lng
  };
}

export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRadians = deg => (deg * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return "Distance unavailable";
  }
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    if (meters >= 1000) return "1.0 km away";
    return `${meters} m away`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} km away`;
  }
  return `${Math.round(distanceKm)} km away`;
}

export function loadSavedLocation() {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lat = parseCoordinate(parsed?.lat, -90, 90);
    const lng = parseCoordinate(parsed?.lng, -180, 180);
    if (lat === null || lng === null) return null;
    return {
      lat,
      lng,
      label: typeof parsed.label === "string" && parsed.label.trim() ? parsed.label.trim() : `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      source: parsed.source === "geolocation" ? "geolocation" : "manual"
    };
  } catch {
    return null;
  }
}

export function saveLocation(location) {
  if (typeof window === "undefined" || !window.localStorage || !location) return;
  try {
    window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function clearSavedLocation() {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LOCATION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getListingDistanceKm(listing, userLocation) {
  if (!listing) return null;
  const coords = extractListingCoordinates(listing);
  if (userLocation && coords) {
    return calculateHaversineKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng);
  }
  const serverDistance = parseCoordinate(listing.distanceKm ?? listing.distance_km, 0, 20050);
  return serverDistance;
}

export function annotateAndFilterListings(
  items,
  { userLocation = null, nearbyOnly = false, radiusKm = DEFAULT_RADIUS_KM } = {}
) {
  const safeItems = Array.isArray(items) ? items : [];
  let withCoordinatesCount = 0;
  let missingCoordinatesCount = 0;

  const annotated = safeItems.map(item => {
    const coords = extractListingCoordinates(item);
    if (coords) {
      withCoordinatesCount += 1;
    } else {
      missingCoordinatesCount += 1;
    }
    const distanceKm = getListingDistanceKm(item, userLocation);
    return {
      ...item,
      _coords: coords,
      _distanceKm: distanceKm
    };
  });

  if (!nearbyOnly) {
    return {
      listings: annotated,
      totalCount: safeItems.length,
      withCoordinatesCount,
      missingCoordinatesCount
    };
  }

  if (!userLocation) {
    return {
      listings: [],
      totalCount: safeItems.length,
      withCoordinatesCount,
      missingCoordinatesCount
    };
  }

  const nearby = annotated
    .filter(item => item._distanceKm !== null && item._distanceKm <= radiusKm)
    .sort((a, b) => a._distanceKm - b._distanceKm);

  return {
    listings: nearby,
    totalCount: safeItems.length,
    withCoordinatesCount,
    missingCoordinatesCount
  };
}
