import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Crosshair, X } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { apiRequest } from "../../lib/api.js";
import { isOwnListing } from "../requests/requestHelpers.js";
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  extractListingImages,
  validateListingForm
} from "./listingHelpers.js";

const INITIAL_FORM = {
  title: "",
  description: "",
  category: "Other",
  quantity: "1",
  unit: "piece",
  condition: "Good",
  price: "0",
  isFree: false,
  address: "",
  latitude: "",
  longitude: "",
  availableUntil: "",
  imageUrlsText: ""
};

export default function ListingFormPage({ mode = "create" }) {
  const { id } = useParams();
  const isEditMode = mode === "edit" || Boolean(id);

  const { firebaseUser, profile, profileLoading, profileError, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [loadingListing, setLoadingListing] = useState(isEditMode);
  const [loadError, setLoadError] = useState("");
  const [notOwner, setNotOwner] = useState(false);

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");

  useEffect(() => {
    if (!isEditMode || !id) {
      setLoadingListing(false);
      return undefined;
    }

    let cancelled = false;
    async function loadExisting() {
      setLoadingListing(true);
      setLoadError("");
      setNotOwner(false);
      try {
        const existing = await apiRequest(`/listings/${id}`);
        if (cancelled) return;

        if (profile && !isOwnListing(existing, profile)) {
          setNotOwner(true);
          return;
        }

        const imgs = extractListingImages(existing);
        const rawDate = existing.available_until ?? existing.availableUntil ?? "";
        const formattedDate =
          typeof rawDate === "string" && rawDate.length >= 10 ? rawDate.slice(0, 10) : "";

        setForm({
          title: existing.title || "",
          description: existing.description || "",
          category: LISTING_CATEGORIES.includes(existing.category) ? existing.category : "Other",
          quantity: existing.quantity !== undefined ? String(existing.quantity) : "1",
          unit: existing.unit || "piece",
          condition: LISTING_CONDITIONS.includes(existing.condition) ? existing.condition : "Good",
          price: existing.price !== undefined ? String(existing.price) : "0",
          isFree: Boolean(existing.is_free || existing.isFree),
          address: existing.address || "",
          latitude:
            existing.latitude !== null && existing.latitude !== undefined
              ? String(existing.latitude)
              : "",
          longitude:
            existing.longitude !== null && existing.longitude !== undefined
              ? String(existing.longitude)
              : "",
          availableUntil: formattedDate,
          imageUrlsText: imgs.join("\n")
        });
      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message || "Could not load listing for editing.");
        }
      } finally {
        if (!cancelled) setLoadingListing(false);
      }
    }

    loadExisting();
    return () => {
      cancelled = true;
    };
  }, [isEditMode, id, profile]);

  function change(e) {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: undefined }));
    }
    if (error) setError("");
  }

  function handleFillLocation() {
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Browser geolocation is unavailable. Enter latitude and longitude manually.");
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setGeoLoading(false);
        setForm(prev => ({
          ...prev,
          latitude: String(Number(pos.coords.latitude.toFixed(6))),
          longitude: String(Number(pos.coords.longitude.toFixed(6)))
        }));
        setFieldErrors(prev => ({ ...prev, latitude: undefined, longitude: undefined }));
      },
      err => {
        setGeoLoading(false);
        if (err?.code === 1) {
          setGeoError("Location permission denied. Enter pickup coordinates manually if desired.");
        } else {
          setGeoError("Could not detect your location. Enter coordinates manually if desired.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    const validation = validateListingForm(form);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      const token = await firebaseUser.getIdToken();
      const targetPath = isEditMode ? `/listings/${id}` : "/listings";
      const method = isEditMode ? "PATCH" : "POST";
      const item = await apiRequest(targetPath, {
        method,
        token,
        body: validation.payload
      });
      navigate(`/materials/${item?.id || id}`);
    } catch (err) {
      setError(err.message || "Could not save listing.");
    } finally {
      setSaving(false);
    }
  }

  if (profileLoading) {
    return <div className="container-shell py-16 text-center text-slate-600">Loading your seller profile…</div>;
  }

  if (profileError || !profile) {
    return (
      <div className="container-shell py-16">
        <div className="notice flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <span>{profileError || "Your ReSource profile could not be loaded."}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline !px-3 !py-1.5 text-xs" onClick={refreshProfile}>
              Retry
            </button>
            <Link to="/profile" className="btn-primary !px-3 !py-1.5 text-xs">
              Open profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!["seller", "both"].includes(profile.role)) {
    return (
      <div className="container-shell py-16">
        <div className="notice flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>Your account role is currently set to Buyer. Switch to Seller or Both to publish materials.</span>
          <Link to="/profile" className="btn-primary shrink-0 !px-4 !py-2 text-xs">
            Update role in profile
          </Link>
        </div>
      </div>
    );
  }

  if (loadingListing) {
    return <div className="container-shell py-16 text-center text-slate-600">Loading listing details…</div>;
  }

  if (loadError) {
    return (
      <div className="container-shell py-16">
        <div className="notice" role="alert">
          {loadError}
        </div>
        <Link to="/materials" className="mt-4 inline-block text-sm font-semibold text-leaf underline">
          Back to materials
        </Link>
      </div>
    );
  }

  if (notOwner) {
    return (
      <div className="container-shell py-16">
        <div className="notice" role="alert">
          You do not have permission to edit this listing because it belongs to another seller.
        </div>
        <Link to={`/materials/${id}`} className="mt-4 inline-block text-sm font-semibold text-leaf underline">
          Return to listing
        </Link>
      </div>
    );
  }

  return (
    <div className="container-shell max-w-3xl py-12">
      <p className="eyebrow !text-leaf">Seller workspace</p>
      <h1 className="section-title">{isEditMode ? "Edit listing" : "Create a listing"}</h1>
      <p className="mt-2 text-sm text-slate-600">
        {isEditMode
          ? "Update your material details, pickup location, or availability."
          : "List surplus construction materials for nearby builders to pick up in person."}
      </p>

      <form className="mt-8 grid gap-5 rounded-3xl bg-white p-6 shadow-sm sm:grid-cols-2" onSubmit={submit} noValidate>
        <div className="sm:col-span-2">
          <label htmlFor="listing-title" className="block text-sm font-semibold text-slate-700">
            Material name
          </label>
          <input
            id="listing-title"
            className="field mt-2"
            name="title"
            value={form.title}
            onChange={change}
            required
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.title)}
          />
          {fieldErrors.title && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="listing-description" className="block text-sm font-semibold text-slate-700">
            Description
          </label>
          <textarea
            id="listing-description"
            className="field mt-2 min-h-28"
            name="description"
            value={form.description}
            onChange={change}
            required
            maxLength={5000}
            aria-invalid={Boolean(fieldErrors.description)}
          />
          {fieldErrors.description && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="listing-category" className="block text-sm font-semibold text-slate-700">
            Category
          </label>
          <select
            id="listing-category"
            className="mt-2 w-full rounded-[11px] border border-[#d8e0da] bg-white px-[13px] py-[11px] text-slate-800 outline-none focus:border-[#2f855a] focus:ring-[3px] focus:ring-[#2f855a]/15"
            name="category"
            value={form.category}
            onChange={change}
          >
            {LISTING_CATEGORIES.map(x => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="listing-condition" className="block text-sm font-semibold text-slate-700">
            Condition
          </label>
          <select
            id="listing-condition"
            className="mt-2 w-full rounded-[11px] border border-[#d8e0da] bg-white px-[13px] py-[11px] text-slate-800 outline-none focus:border-[#2f855a] focus:ring-[3px] focus:ring-[#2f855a]/15"
            name="condition"
            value={form.condition}
            onChange={change}
          >
            {LISTING_CONDITIONS.map(x => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="listing-quantity" className="block text-sm font-semibold text-slate-700">
            Quantity
          </label>
          <input
            id="listing-quantity"
            className="field mt-2"
            type="number"
            min="0.001"
            step="0.001"
            name="quantity"
            value={form.quantity}
            onChange={change}
            required
            aria-invalid={Boolean(fieldErrors.quantity)}
          />
          {fieldErrors.quantity && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.quantity}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="listing-unit" className="block text-sm font-semibold text-slate-700">
            Unit
          </label>
          <input
            id="listing-unit"
            className="field mt-2"
            name="unit"
            value={form.unit}
            onChange={change}
            required
            maxLength={50}
            aria-invalid={Boolean(fieldErrors.unit)}
          />
          {fieldErrors.unit && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.unit}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
          <input type="checkbox" name="isFree" checked={form.isFree} onChange={change} />
          <span>This material is free</span>
        </label>

        {!form.isFree && (
          <div>
            <label htmlFor="listing-price" className="block text-sm font-semibold text-slate-700">
              Price (৳)
            </label>
            <input
              id="listing-price"
              className="field mt-2"
              type="number"
              min="0"
              step="0.01"
              name="price"
              value={form.price}
              onChange={change}
              aria-invalid={Boolean(fieldErrors.price)}
            />
            {fieldErrors.price && (
              <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                {fieldErrors.price}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="listing-available-until" className="block text-sm font-semibold text-slate-700">
            Available until <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="listing-available-until"
            className="field mt-2"
            type="date"
            name="availableUntil"
            value={form.availableUntil}
            onChange={change}
            aria-invalid={Boolean(fieldErrors.availableUntil)}
          />
          {fieldErrors.availableUntil && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.availableUntil}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="listing-address" className="block text-sm font-semibold text-slate-700">
            Pickup address <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="listing-address"
            className="field mt-2"
            name="address"
            value={form.address}
            onChange={change}
            maxLength={500}
            placeholder="e.g. Agrabad, Chattogram"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-sand/40 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-forest">Pickup coordinates (optional)</h2>
              <p className="text-xs text-slate-500">
                Helps nearby buyers find your material within 1 km. Leave blank if you prefer address-only.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleFillLocation}
                disabled={geoLoading}
                className="btn-outline !px-3 !py-1.5 text-xs"
              >
                <Crosshair size={14} className={geoLoading ? "animate-spin" : ""} aria-hidden="true" />
                <span>{geoLoading ? "Detecting…" : "Use my location"}</span>
              </button>
              {(form.latitude || form.longitude) && (
                <button
                  type="button"
                  onClick={() => {
                    setForm(prev => ({ ...prev, latitude: "", longitude: "" }));
                    setFieldErrors(prev => ({ ...prev, latitude: undefined, longitude: undefined }));
                  }}
                  className="btn-outline !px-3 !py-1.5 text-xs"
                >
                  <X size={14} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {geoError && (
            <p className="notice mt-3 text-xs" role="alert">
              {geoError}
            </p>
          )}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="listing-latitude" className="block text-xs font-semibold text-slate-700">
                Latitude
              </label>
              <input
                id="listing-latitude"
                className="field mt-1 text-sm"
                type="number"
                step="any"
                name="latitude"
                placeholder="e.g. 22.3257"
                value={form.latitude}
                onChange={change}
                aria-invalid={Boolean(fieldErrors.latitude)}
              />
              {fieldErrors.latitude && (
                <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.latitude}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="listing-longitude" className="block text-xs font-semibold text-slate-700">
                Longitude
              </label>
              <input
                id="listing-longitude"
                className="field mt-1 text-sm"
                type="number"
                step="any"
                name="longitude"
                placeholder="e.g. 91.8127"
                value={form.longitude}
                onChange={change}
                aria-invalid={Boolean(fieldErrors.longitude)}
              />
              {fieldErrors.longitude && (
                <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.longitude}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="listing-image-urls" className="block text-sm font-semibold text-slate-700">
            Image URLs <span className="font-normal text-slate-400">(optional, one https:// URL per line)</span>
          </label>
          <textarea
            id="listing-image-urls"
            className="field mt-2 min-h-20 text-sm"
            name="imageUrlsText"
            value={form.imageUrlsText}
            onChange={change}
            placeholder="https://example.com/bricks-1.jpg"
            aria-invalid={Boolean(fieldErrors.imageUrlsText)}
          />
          <p className="mt-1 text-xs text-slate-500">
            Direct file upload is not yet enabled; paste hosted HTTP/HTTPS image URLs if available.
          </p>
          {fieldErrors.imageUrlsText && (
            <p className="mt-1 text-xs font-medium text-orange-800" role="alert">
              {fieldErrors.imageUrlsText}
            </p>
          )}
        </div>

        {error && (
          <p className="notice sm:col-span-2" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving
              ? isEditMode
                ? "Saving changes…"
                : "Publishing…"
              : isEditMode
                ? "Save changes"
                : "Publish listing"}
          </button>
          <button type="button" className="btn-outline" onClick={() => navigate(-1)}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
