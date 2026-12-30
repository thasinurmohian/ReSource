import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search, MapPin, Package, Navigation, Heart } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useWishlist } from "../wishlist/WishlistContext.jsx";
import LocationControlPanel from "./LocationControlPanel.jsx";
import {
  DEFAULT_RADIUS_KM,
  annotateAndFilterListings,
  clearSavedLocation,
  formatDistance,
  loadSavedLocation,
  saveLocation
} from "./locationHelpers.js";

export default function ListingsPage({ initialNearby = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isSaved, toggleItem } = useWishlist();
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [nearbyOnly, setNearbyOnly] = useState(
    () => initialNearby || searchParams.get("nearby") === "1"
  );
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [userLocation, setUserLocation] = useState(() => loadSavedLocation());

  useEffect(() => {
    if (initialNearby) {
      setNearbyOnly(true);
    } else if (searchParams.get("nearby") === "1") {
      setNearbyOnly(true);
    } else {
      setNearbyOnly(false);
    }
  }, [initialNearby, searchParams]);

  async function load(q = "") {
    setLoading(true);
    setError("");
    try {
      // TODO(backend-coordination): Once backend/Sudipta implements GET /api/discovery/nearby
      // with latitude/longitude columns on listings, switch nearby queries to the server endpoint.
      const data = await apiRequest(`/listings${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setItems(Array.isArray(data) ? data : data.data || []);
    } catch (e) {
      setError(e.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(searchParams.get("q") || "");
  }, []);

  function handleLocationChange(nextLocation) {
    setUserLocation(nextLocation);
    if (nextLocation) {
      saveLocation(nextLocation);
    } else {
      clearSavedLocation();
    }
  }

  function handleModeChange(nextNearby) {
    setNearbyOnly(nextNearby);
    const nextParams = new URLSearchParams(searchParams);
    if (nextNearby) {
      nextParams.set("nearby", "1");
      setSearchParams(nextParams, { replace: true });
      return;
    }

    nextParams.delete("nearby");
    if (location.pathname === "/nearby") {
      const search = nextParams.toString();
      navigate(`/materials${search ? `?${search}` : ""}`, { replace: true });
      return;
    }
    setSearchParams(nextParams, { replace: true });
  }

  function handleResetAll() {
    setQuery("");
    setRadiusKm(DEFAULT_RADIUS_KM);
    setNearbyOnly(false);
    if (location.pathname === "/nearby") {
      navigate("/materials", { replace: true });
    } else {
      setSearchParams(new URLSearchParams(), { replace: true });
    }
    load("");
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    const nextParams = new URLSearchParams(searchParams);
    if (trimmed) {
      nextParams.set("q", trimmed);
    } else {
      nextParams.delete("q");
    }
    setSearchParams(nextParams, { replace: true });
    load(trimmed);
  }

  const { listings, totalCount, missingCoordinatesCount } = useMemo(
    () =>
      annotateAndFilterListings(items, {
        userLocation,
        nearbyOnly,
        radiusKm
      }),
    [items, userLocation, nearbyOnly, radiusKm]
  );

  return (
    <div className="container-shell py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow !text-leaf">{nearbyOnly ? "Nearby discovery" : "Marketplace"}</p>
          <h1 className="section-title">{nearbyOnly ? "Materials near you" : "Find materials"}</h1>
          <p className="mt-2 text-slate-600">
            {nearbyOnly
              ? `Showing listings within ${radiusKm} km, sorted closest-first.`
              : "Browse materials listed by the ReSource community."}
          </p>
        </div>

        <form className="flex w-full max-w-md gap-2" onSubmit={handleSearchSubmit}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3.5 text-slate-400" size={18} aria-hidden="true" />
            <input
              className="field !pl-10"
              aria-label="Search construction materials"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search bricks, timber, tiles…"
            />
          </div>
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-2xl border border-emerald-950/10 bg-white p-1 shadow-sm"
          role="group"
          aria-label="Listing discovery mode"
        >
          <button
            type="button"
            onClick={() => handleModeChange(false)}
            aria-pressed={!nearbyOnly}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              !nearbyOnly ? "bg-forest text-white" : "text-slate-600 hover:text-forest"
            }`}
          >
            All materials
          </button>
          <button
            type="button"
            onClick={() => handleModeChange(true)}
            aria-pressed={nearbyOnly}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              nearbyOnly ? "bg-forest text-white" : "text-slate-600 hover:text-forest"
            }`}
          >
            <MapPin size={15} aria-hidden="true" />
            <span>Nearby ({radiusKm} km)</span>
          </button>
        </div>

        {!loading && !error && (
          <p className="text-sm text-slate-600" aria-live="polite">
            {nearbyOnly && !userLocation
              ? "Select a location to filter nearby results."
              : `Showing ${listings.length} of ${totalCount} material${totalCount === 1 ? "" : "s"}`}
          </p>
        )}
      </div>

      <LocationControlPanel
        userLocation={userLocation}
        onLocationChange={handleLocationChange}
        radiusKm={radiusKm}
        onRadiusChange={setRadiusKm}
        nearbyOnly={nearbyOnly}
        onResetAll={handleResetAll}
      />

      {loading ? (
        <p className="py-16 text-center text-slate-500">Loading materials…</p>
      ) : error ? (
        <div className="notice mt-8" role="alert">
          {error}
          <p className="mt-1 text-sm">Check that the backend is running and the database is configured.</p>
          <button type="button" className="mt-3 underline" onClick={() => load(query.trim())}>
            Try again
          </button>
        </div>
      ) : nearbyOnly && !userLocation ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <MapPin className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">Choose a location to discover nearby materials</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Use your browser location or pick a manual area above to find listings within {DEFAULT_RADIUS_KM} km.
          </p>
          <button type="button" onClick={() => handleModeChange(false)} className="btn-outline mt-5">
            Browse all materials instead
          </button>
        </div>
      ) : listings.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <Package className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">
            {nearbyOnly ? `No materials found within ${radiusKm} km` : "No materials found yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
            {nearbyOnly ? (
              <>
                No listings with pickup coordinates matched within {radiusKm} km of{" "}
                <strong>{userLocation.label}</strong>.
                {missingCoordinatesCount > 0 && (
                  <>
                    {" "}
                    ({missingCoordinatesCount} fetched listing{missingCoordinatesCount === 1 ? "" : "s"} do not
                    include pickup coordinates yet.)
                  </>
                )}
              </>
            ) : (
              "Try another search or check back later."
            )}
          </p>
          {nearbyOnly && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {radiusKm < 5 && (
                <button type="button" onClick={() => setRadiusKm(5)} className="btn-primary">
                  Expand radius to 5 km
                </button>
              )}
              <button type="button" onClick={() => handleModeChange(false)} className="btn-outline">
                Browse all materials
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {nearbyOnly && missingCoordinatesCount > 0 && (
            <p className="mt-6 text-xs text-slate-500">
              Note: {missingCoordinatesCount} listing{missingCoordinatesCount === 1 ? "" : "s"} without pickup
              coordinates {missingCoordinatesCount === 1 ? "is" : "are"} excluded from radius filtering.
            </p>
          )}
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map(item => {
              const saved = isSaved(item.id);
              return (
                <article key={item.id} className="material-card flex flex-col justify-between">
                  <Link to={`/materials/${item.id}`} className="block flex-1">
                    <div className="flex h-40 items-center justify-center bg-emerald-50 text-5xl" aria-hidden="true">
                      🧱
                    </div>
                    <div className="p-5 pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-bold text-forest">{item.title}</h2>
                        <span className="price-tag">{item.is_free || item.isFree ? "Free" : `৳${item.price}`}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {item.category} · {item.condition}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin size={13} aria-hidden="true" />
                          {item.address || "Location unspecified"}
                        </span>
                      </div>
                      {(userLocation || item._distanceKm !== null) && (
                        <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-semibold text-leaf">
                          <Navigation size={13} aria-hidden="true" />
                          <span>
                            {item._distanceKm !== null
                              ? formatDistance(item._distanceKm)
                              : "Distance unavailable (coordinates missing)"}
                          </span>
                        </div>
                      )}
                    </div>
                  </Link>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
                    <Link to={`/materials/${item.id}`} className="text-xs font-bold text-leaf hover:underline">
                      View details
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      aria-pressed={saved}
                      aria-label={saved ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        saved
                          ? "border-leaf/40 bg-emerald-50 text-forest"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Heart size={13} className={saved ? "fill-leaf text-leaf" : ""} aria-hidden="true" />
                      <span>{saved ? "Saved" : "Save"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
