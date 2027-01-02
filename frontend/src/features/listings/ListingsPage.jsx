import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search, MapPin, Package, Navigation, Heart, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "../../lib/api.js";
import { useWishlist } from "../wishlist/WishlistContext.jsx";
import LocationControlPanel from "./LocationControlPanel.jsx";
import MaterialImage from "./MaterialImage.jsx";
import {
  DEFAULT_PAGE_SIZE,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  buildListingsQueryString,
  filterListingsClientSide,
  paginateItems
} from "./listingHelpers.js";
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
  const [category, setCategory] = useState(() => searchParams.get("category") || "");
  const [condition, setCondition] = useState(() => searchParams.get("condition") || "");
  const [freeOnly, setFreeOnly] = useState(() => searchParams.get("free") === "true");
  const [minPrice, setMinPrice] = useState(() => searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get("maxPrice") || "");
  const [page, setPage] = useState(1);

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

  async function load(filters = { q: query, category, condition, freeOnly, minPrice, maxPrice }) {
    setLoading(true);
    setError("");
    try {
      // TODO(backend-coordination): Once backend/Sudipta implements GET /api/discovery/nearby
      // with latitude/longitude columns on listings, switch nearby queries to the server endpoint.
      const qs = buildListingsQueryString(filters);
      const data = await apiRequest(`/listings${qs}`);
      setItems(Array.isArray(data) ? data : data.data || []);
    } catch (e) {
      setError(e.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load({
      q: searchParams.get("q") || "",
      category: searchParams.get("category") || "",
      condition: searchParams.get("condition") || "",
      freeOnly: searchParams.get("free") === "true",
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || ""
    });
  }, []);

  function syncUrlAndFetch(nextFilters) {
    const nextParams = new URLSearchParams();
    if (nearbyOnly) nextParams.set("nearby", "1");
    if (nextFilters.q.trim()) nextParams.set("q", nextFilters.q.trim());
    if (nextFilters.category) nextParams.set("category", nextFilters.category);
    if (nextFilters.condition) nextParams.set("condition", nextFilters.condition);
    if (nextFilters.freeOnly) nextParams.set("free", "true");
    if (nextFilters.minPrice !== "") nextParams.set("minPrice", nextFilters.minPrice);
    if (nextFilters.maxPrice !== "") nextParams.set("maxPrice", nextFilters.maxPrice);
    setSearchParams(nextParams, { replace: true });
    setPage(1);
    load(nextFilters);
  }

  function handleLocationChange(nextLocation) {
    setUserLocation(nextLocation);
    setPage(1);
    if (nextLocation) {
      saveLocation(nextLocation);
    } else {
      clearSavedLocation();
    }
  }

  function handleModeChange(nextNearby) {
    setNearbyOnly(nextNearby);
    setPage(1);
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

  function handleResetFiltersOnly() {
    const cleared = { q: "", category: "", condition: "", freeOnly: false, minPrice: "", maxPrice: "" };
    setQuery("");
    setCategory("");
    setCondition("");
    setFreeOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    syncUrlAndFetch(cleared);
  }

  function handleResetAll() {
    setQuery("");
    setCategory("");
    setCondition("");
    setFreeOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setRadiusKm(DEFAULT_RADIUS_KM);
    setNearbyOnly(false);
    setPage(1);
    if (location.pathname === "/nearby") {
      navigate("/materials", { replace: true });
    } else {
      setSearchParams(new URLSearchParams(), { replace: true });
    }
    load({ q: "", category: "", condition: "", freeOnly: false, minPrice: "", maxPrice: "" });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    syncUrlAndFetch({ q: query, category, condition, freeOnly, minPrice, maxPrice });
  }

  const hasActiveFilters = Boolean(query.trim() || category || condition || freeOnly || minPrice || maxPrice);

  const filteredByAttributes = useMemo(
    () =>
      filterListingsClientSide(items, {
        q: query,
        category,
        condition,
        freeOnly,
        minPrice,
        maxPrice
      }),
    [items, query, category, condition, freeOnly, minPrice, maxPrice]
  );

  const { listings, totalCount, missingCoordinatesCount } = useMemo(
    () =>
      annotateAndFilterListings(filteredByAttributes, {
        userLocation,
        nearbyOnly,
        radiusKm
      }),
    [filteredByAttributes, userLocation, nearbyOnly, radiusKm]
  );

  const { pageItems, totalPages, currentPage } = useMemo(
    () => paginateItems(listings, page, DEFAULT_PAGE_SIZE),
    [listings, page]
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

      <section
        className="mt-5 rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-5"
        aria-label="Material filters"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="filter-category" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Category
            </label>
            <select
              id="filter-category"
              className="mt-1.5 w-full rounded-[11px] border border-[#d8e0da] bg-white px-[13px] py-[10px] text-sm text-slate-800 outline-none focus:border-[#2f855a] focus:ring-[3px] focus:ring-[#2f855a]/15"
              value={category}
              onChange={e => {
                const next = e.target.value;
                setCategory(next);
                syncUrlAndFetch({ q: query, category: next, condition, freeOnly, minPrice, maxPrice });
              }}
            >
              <option value="">All categories</option>
              {LISTING_CATEGORIES.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-condition" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Condition
            </label>
            <select
              id="filter-condition"
              className="mt-1.5 w-full rounded-[11px] border border-[#d8e0da] bg-white px-[13px] py-[10px] text-sm text-slate-800 outline-none focus:border-[#2f855a] focus:ring-[3px] focus:ring-[#2f855a]/15"
              value={condition}
              onChange={e => {
                const next = e.target.value;
                setCondition(next);
                syncUrlAndFetch({ q: query, category, condition: next, freeOnly, minPrice, maxPrice });
              }}
            >
              <option value="">All conditions</option>
              {LISTING_CONDITIONS.map(c => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-min-price" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Min price (৳)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="1"
              placeholder="0"
              disabled={freeOnly}
              className="field mt-1.5 !py-2 text-sm disabled:bg-slate-50"
              value={freeOnly ? "" : minPrice}
              onChange={e => {
                const next = e.target.value;
                setMinPrice(next);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label htmlFor="filter-max-price" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Max price (৳)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              placeholder="Any"
              disabled={freeOnly}
              className="field mt-1.5 !py-2 text-sm disabled:bg-slate-50"
              value={freeOnly ? "" : maxPrice}
              onChange={e => {
                const next = e.target.value;
                setMaxPrice(next);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={e => {
                  const next = e.target.checked;
                  setFreeOnly(next);
                  syncUrlAndFetch({
                    q: query,
                    category,
                    condition,
                    freeOnly: next,
                    minPrice: next ? "" : minPrice,
                    maxPrice: next ? "" : maxPrice
                  });
                }}
              />
              <span>Free only</span>
            </label>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFiltersOnly}
                className="btn-outline !px-3 !py-1.5 text-xs"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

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
          <button
            type="button"
            className="mt-3 underline"
            onClick={() => load({ q: query, category, condition, freeOnly, minPrice, maxPrice })}
          >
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
            ) : hasActiveFilters ? (
              "Try clearing one or more filters or adjusting your search query."
            ) : (
              "Try another search or check back later."
            )}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <button type="button" onClick={handleResetFiltersOnly} className="btn-outline">
                Clear filters
              </button>
            )}
            {nearbyOnly && radiusKm < 5 && (
              <button type="button" onClick={() => setRadiusKm(5)} className="btn-primary">
                Expand radius to 5 km
              </button>
            )}
            {nearbyOnly && (
              <button type="button" onClick={() => handleModeChange(false)} className="btn-outline">
                Browse all materials
              </button>
            )}
          </div>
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
            {pageItems.map(item => {
              const saved = isSaved(item.id);
              return (
                <article key={item.id} className="material-card flex flex-col justify-between">
                  <Link to={`/materials/${item.id}`} className="block flex-1">
                    <MaterialImage listing={item} className="h-40 w-full" iconSize={40} />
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

          {totalPages > 1 && (
            <nav
              className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-950/10 bg-white px-4 py-3"
              aria-label="Listings pagination"
            >
              <p className="text-xs font-semibold text-slate-600">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="btn-outline !px-3 !py-1.5 text-xs disabled:opacity-50"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="btn-outline !px-3 !py-1.5 text-xs disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
