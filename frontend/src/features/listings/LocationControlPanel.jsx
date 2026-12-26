import { useState } from "react";
import { Compass, Crosshair, MapPin, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import {
  DEFAULT_RADIUS_KM,
  MANUAL_LOCATION_PRESETS,
  RADIUS_PRESETS_KM,
  validateManualCoordinates
} from "./locationHelpers.js";

export default function LocationControlPanel({
  userLocation,
  onLocationChange,
  radiusKm,
  onRadiusChange,
  nearbyOnly,
  onResetAll
}) {
  const [geoStatus, setGeoStatus] = useState("idle"); // idle | loading | granted | denied | error | unsupported
  const [geoMessage, setGeoMessage] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const [selectedPreset, setSelectedPreset] = useState("");
  const [manualLabel, setManualLabel] = useState(userLocation?.source === "manual" ? userLocation.label : "");
  const [manualLat, setManualLat] = useState(userLocation ? String(userLocation.lat) : "");
  const [manualLng, setManualLng] = useState(userLocation ? String(userLocation.lng) : "");
  const [manualErrors, setManualErrors] = useState({});

  function requestCurrentLocation() {
    setGeoMessage("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("unsupported");
      setGeoMessage("Browser geolocation is unavailable on this device. Choose a manual location below.");
      setManualOpen(true);
      return;
    }

    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      position => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const nextLocation = {
          lat,
          lng,
          label: "Current device location",
          source: "geolocation"
        };
        setGeoStatus("granted");
        setGeoMessage("");
        setManualOpen(false);
        setManualErrors({});
        setManualLat(String(lat));
        setManualLng(String(lng));
        setManualLabel("Current device location");
        onLocationChange(nextLocation);
      },
      err => {
        if (err?.code === 1) {
          setGeoStatus("denied");
          setGeoMessage(
            "Location permission was denied. You can continue browsing all materials or select a manual location below."
          );
        } else if (err?.code === 3) {
          setGeoStatus("error");
          setGeoMessage("Location request timed out. Try again or enter a manual location below.");
        } else {
          setGeoStatus("error");
          setGeoMessage("Could not determine your current location. Try again or enter a manual location below.");
        }
        setManualOpen(true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function handlePresetChange(e) {
    const presetId = e.target.value;
    setSelectedPreset(presetId);
    setManualErrors({});
    if (!presetId) return;

    const preset = MANUAL_LOCATION_PRESETS.find(item => item.id === presetId);
    if (!preset) return;

    setManualLat(String(preset.lat));
    setManualLng(String(preset.lng));
    setManualLabel(preset.label);
  }

  function handleManualSubmit(e) {
    e.preventDefault();
    const validation = validateManualCoordinates(manualLat, manualLng);
    if (!validation.valid) {
      setManualErrors(validation.errors);
      return;
    }

    const cleanLabel =
      manualLabel.trim() || `${validation.lat.toFixed(4)}, ${validation.lng.toFixed(4)}`;

    setManualErrors({});
    setGeoStatus("idle");
    setGeoMessage("");
    setManualOpen(false);
    onLocationChange({
      lat: validation.lat,
      lng: validation.lng,
      label: cleanLabel,
      source: "manual"
    });
  }

  function handleClearLocation() {
    setGeoStatus("idle");
    setGeoMessage("");
    setManualErrors({});
    setSelectedPreset("");
    onLocationChange(null);
  }

  return (
    <section
      className="mt-6 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="location-discovery-heading"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-leaf">
            <Compass size={15} aria-hidden="true" />
            <span id="location-discovery-heading">Location &amp; 1 km Nearby Discovery</span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            Share your location to find surplus materials within{" "}
            <strong className="text-forest">{DEFAULT_RADIUS_KM} km</strong> and reduce transport cost and waste.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={requestCurrentLocation}
            disabled={geoStatus === "loading"}
            className="btn-primary !px-4 !py-2.5 text-xs sm:text-sm"
          >
            <Crosshair size={16} className={geoStatus === "loading" ? "animate-spin" : ""} aria-hidden="true" />
            <span>
              {geoStatus === "loading"
                ? "Detecting location…"
                : geoStatus === "denied" || geoStatus === "error"
                  ? "Retry current location"
                  : "Use current location"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setManualOpen(open => !open)}
            aria-expanded={manualOpen}
            aria-controls="manual-location-panel"
            className="btn-outline !px-4 !py-2.5 text-xs sm:text-sm"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>{manualOpen ? "Hide manual location" : "Set manual location"}</span>
          </button>

          {(userLocation || nearbyOnly || radiusKm !== DEFAULT_RADIUS_KM) && (
            <button
              type="button"
              onClick={() => {
                handleClearLocation();
                onResetAll?.();
              }}
              className="btn-outline !px-3 !py-2.5 text-xs sm:text-sm"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {userLocation && (
        <div
          className="mt-4 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
          role="status"
        >
          <div className="flex items-start gap-2.5 text-sm text-forest">
            <MapPin size={17} className="mt-0.5 shrink-0 text-leaf" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">
                Active search area: <span className="break-words">{userLocation.label}</span>
              </p>
              <p className="text-xs text-slate-600">
                Coordinates: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)} (
                {userLocation.source === "geolocation" ? "Browser GPS" : "Manual"})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Radius:</span>
            {RADIUS_PRESETS_KM.map(presetKm => {
              const active = radiusKm === presetKm;
              return (
                <button
                  key={presetKm}
                  type="button"
                  onClick={() => onRadiusChange(presetKm)}
                  aria-pressed={active}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                    active
                      ? "bg-forest text-white"
                      : "border border-emerald-950/15 bg-white text-slate-700 hover:bg-emerald-100"
                  }`}
                >
                  {presetKm} km{presetKm === DEFAULT_RADIUS_KM ? " (default)" : ""}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleClearLocation}
              aria-label="Clear selected location"
              title="Clear selected location"
              className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X size={13} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {geoMessage && (
        <div className="notice mt-4" role="alert">
          {geoMessage}
        </div>
      )}

      {manualOpen && (
        <form
          id="manual-location-panel"
          onSubmit={handleManualSubmit}
          className="mt-4 grid gap-4 rounded-2xl border border-slate-200 bg-sand/50 p-4 sm:grid-cols-2"
          noValidate
        >
          <div>
            <label htmlFor="manual-preset" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Preset area
            </label>
            <select
              id="manual-preset"
              className="mt-1.5 w-full rounded-[11px] border border-[#d8e0da] bg-white px-[13px] py-[11px] text-sm text-slate-800 outline-none focus:border-[#2f855a] focus:ring-[3px] focus:ring-[#2f855a]/15"
              value={selectedPreset}
              onChange={handlePresetChange}
            >
              <option value="">Choose an area…</option>
              {MANUAL_LOCATION_PRESETS.map(preset => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="manual-lat" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Latitude
            </label>
            <input
              id="manual-lat"
              type="number"
              step="any"
              placeholder="e.g. 22.3257"
              className="field mt-1.5 text-sm"
              value={manualLat}
              onChange={e => {
                setManualLat(e.target.value);
                setSelectedPreset("");
                if (manualErrors.lat) setManualErrors(prev => ({ ...prev, lat: undefined }));
              }}
              aria-invalid={Boolean(manualErrors.lat)}
              aria-describedby={manualErrors.lat ? "manual-lat-error" : undefined}
            />
            {manualErrors.lat && (
              <p id="manual-lat-error" className="mt-1 text-xs font-medium text-orange-800" role="alert">
                {manualErrors.lat}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="manual-lng" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Longitude
            </label>
            <input
              id="manual-lng"
              type="number"
              step="any"
              placeholder="e.g. 91.8127"
              className="field mt-1.5 text-sm"
              value={manualLng}
              onChange={e => {
                setManualLng(e.target.value);
                setSelectedPreset("");
                if (manualErrors.lng) setManualErrors(prev => ({ ...prev, lng: undefined }));
              }}
              aria-invalid={Boolean(manualErrors.lng)}
              aria-describedby={manualErrors.lng ? "manual-lng-error" : undefined}
            />
            {manualErrors.lng && (
              <p id="manual-lng-error" className="mt-1 text-xs font-medium text-orange-800" role="alert">
                {manualErrors.lng}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="manual-label" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Area label <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="manual-label"
              type="text"
              maxLength={80}
              placeholder="e.g. Agrabad site"
              className="field mt-1.5 text-sm"
              value={manualLabel}
              onChange={e => setManualLabel(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button type="submit" className="btn-primary !px-4 !py-2 text-xs sm:text-sm">
              Apply manual location
            </button>
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="btn-outline !px-4 !py-2 text-xs sm:text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
