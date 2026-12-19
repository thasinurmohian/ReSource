import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  LogOut,
  Mail,
  Phone,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  User
} from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import {
  ROLE_OPTIONS,
  formatProfileDate,
  getInitials,
  getRoleLabel,
  normalizeProfile,
  validateProfileForm
} from "./profileHelpers.js";

function ProfileAvatar({ avatarUrl, displayName, email }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={displayName ? `${displayName} avatar` : "Profile avatar"}
        onError={() => setImgFailed(true)}
        className="h-20 w-20 shrink-0 rounded-2xl border border-emerald-950/10 object-cover bg-emerald-50"
      />
    );
  }

  return (
    <div
      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-forest text-2xl font-black text-white"
      aria-hidden="true"
    >
      {getInitials(displayName, email)}
    </div>
  );
}

export default function ProfilePage() {
  const {
    firebaseUser,
    profile,
    profileLoading,
    profileError,
    profileMissing,
    refreshProfile,
    updateUserProfile,
    logout
  } = useAuth();
  const navigate = useNavigate();

  const normalized = normalizeProfile(profile, firebaseUser);
  const displayName = normalized.displayName || firebaseUser?.displayName || "";

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    displayName: "",
    phone: "",
    avatarUrl: "",
    role: "buyer"
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (!editing) {
      setForm({
        displayName: normalized.displayName || firebaseUser?.displayName || "",
        phone: normalized.phone || "",
        avatarUrl: normalized.avatarUrl || "",
        role: normalized.role || "buyer"
      });
    }
  }, [
    editing,
    normalized.displayName,
    normalized.phone,
    normalized.avatarUrl,
    normalized.role,
    firebaseUser?.displayName
  ]);

  function startEditing() {
    setSaveError("");
    setSaveSuccess("");
    setFieldErrors({});
    setForm({
      displayName: normalized.displayName || firebaseUser?.displayName || "",
      phone: normalized.phone || "",
      avatarUrl: normalized.avatarUrl || "",
      role: normalized.role || "buyer"
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setFieldErrors({});
    setSaveError("");
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (saveError) setSaveError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaveError("");
    setSaveSuccess("");

    const validation = validateProfileForm(form);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      await updateUserProfile(validation.cleaned);
      setEditing(false);
      setFieldErrors({});
      setSaveSuccess("Your profile has been updated.");
    } catch (err) {
      setSaveError(err.message || "Could not update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setLogoutError(err.message || "Could not sign out cleanly.");
      setLoggingOut(false);
    }
  }

  const createdLabel = formatProfileDate(normalized.createdAt);
  const updatedLabel = formatProfileDate(normalized.updatedAt);
  const canSell = ["seller", "both"].includes(normalized.role);

  return (
    <div className="container-shell max-w-4xl py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Account</p>
          <h1 className="section-title">Your profile</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Manage your ReSource identity, contact details, and marketplace role.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile && !editing && (
            <button type="button" onClick={startEditing} className="btn-primary">
              <Edit3 size={16} aria-hidden="true" />
              <span>Edit profile</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="btn-outline"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{loggingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </div>

      {logoutError && (
        <div className="notice mt-6" role="alert">
          {logoutError}
        </div>
      )}

      {saveSuccess && (
        <div
          className="mt-6 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
          role="status"
        >
          <CheckCircle2 size={18} className="shrink-0 text-leaf" aria-hidden="true" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {profileLoading && !profile && (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-600 shadow-sm">
          Loading your ReSource profile…
        </div>
      )}

      {!profileLoading && profileError && !profile && (
        <section className="mt-8 rounded-3xl border border-orange-200 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="profile-recovery-heading">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-orange-700" size={22} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 id="profile-recovery-heading" className="text-xl font-bold text-forest">
                {profileMissing ? "Backend profile not found" : "Could not load your ReSource profile"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{profileError}</p>

              <div className="mt-4 rounded-2xl bg-sand/70 p-4 text-sm text-slate-700">
                <p className="font-semibold text-forest">Active Firebase session</p>
                <p className="mt-1 break-all">Email: {firebaseUser?.email || "Unavailable"}</p>
                {firebaseUser?.displayName && <p className="mt-1">Firebase display name: {firebaseUser.displayName}</p>}
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={refreshProfile}
                  disabled={profileLoading}
                  className="btn-primary"
                >
                  <RefreshCw size={16} className={profileLoading ? "animate-spin" : ""} aria-hidden="true" />
                  <span>{profileLoading ? "Retrying…" : "Retry profile sync"}</span>
                </button>
                {profileMissing && !editing && (
                  <button type="button" onClick={startEditing} className="btn-outline">
                    <User size={16} aria-hidden="true" />
                    <span>Complete profile setup</span>
                  </button>
                )}
              </div>

              {profileMissing && (
                <p className="mt-3 text-xs text-slate-500">
                  Recovery submits <code>PATCH /api/profiles/me</code> using your verified Firebase token. If the backend does not support profile creation on <code>PATCH</code>, coordinate with backend to provision profiles on first login.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {editing && (
        <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8" aria-labelledby="edit-profile-heading">
          <h2 id="edit-profile-heading" className="text-2xl font-extrabold text-forest">
            {profile ? "Edit profile details" : "Set up your ReSource profile"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Email stays linked to your Firebase login and cannot be changed here.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-5 sm:grid-cols-2" noValidate>
            <div className="sm:col-span-2">
              <label htmlFor="profile-display-name" className="block text-sm font-semibold text-slate-700">
                Full name
              </label>
              <input
                id="profile-display-name"
                name="displayName"
                type="text"
                autoComplete="name"
                className="field mt-2"
                value={form.displayName}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.displayName)}
                aria-describedby={fieldErrors.displayName ? "profile-name-error" : undefined}
                required
              />
              {fieldErrors.displayName && (
                <p id="profile-name-error" className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.displayName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="profile-phone" className="block text-sm font-semibold text-slate-700">
                Phone number <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="e.g. +880 1711-000000"
                className="field mt-2"
                value={form.phone}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "profile-phone-error" : undefined}
              />
              {fieldErrors.phone && (
                <p id="profile-phone-error" className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="profile-avatar-url" className="block text-sm font-semibold text-slate-700">
                Profile image URL <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="profile-avatar-url"
                name="avatarUrl"
                type="url"
                placeholder="https://example.com/avatar.jpg"
                className="field mt-2"
                value={form.avatarUrl}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.avatarUrl)}
                aria-describedby={fieldErrors.avatarUrl ? "profile-avatar-error" : undefined}
              />
              {fieldErrors.avatarUrl && (
                <p id="profile-avatar-error" className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.avatarUrl}
                </p>
              )}
            </div>

            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-semibold text-slate-700">Marketplace role</legend>
              <p className="mt-1 text-xs text-slate-500">
                Choose whether you browse and request materials, publish surplus materials, or both.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {ROLE_OPTIONS.map(option => {
                  const selected = form.role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer flex-col rounded-2xl border p-4 transition focus-within:ring-2 focus-within:ring-leaf ${
                        selected ? "border-leaf bg-emerald-50/70" : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-forest">
                        <input
                          type="radio"
                          name="role"
                          value={option.value}
                          checked={selected}
                          onChange={handleChange}
                          className="accent-leaf"
                        />
                        <span>{option.label}</span>
                      </span>
                      <span className="mt-2 text-xs leading-5 text-slate-600">{option.description}</span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.role && (
                <p className="mt-1.5 text-xs font-medium text-orange-800" role="alert">
                  {fieldErrors.role}
                </p>
              )}
            </fieldset>

            {saveError && (
              <div className="notice sm:col-span-2" role="alert">
                {saveError}
              </div>
            )}

            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? "Saving changes…" : "Save changes"}
              </button>
              <button type="button" onClick={cancelEditing} disabled={saving} className="btn-outline">
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {profile && !editing && (
        <div className="mt-8 grid gap-6 md:grid-cols-[1.5fr_1fr]">
          <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8" aria-label="Profile information">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <ProfileAvatar
                avatarUrl={normalized.avatarUrl}
                displayName={displayName}
                email={normalized.email}
              />
              <div className="min-w-0">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-forest">
                  {getRoleLabel(normalized.role)}
                </span>
                <h2 className="mt-2 break-words text-2xl font-black text-forest">
                  {displayName || "Name not set"}
                </h2>
                <p className="mt-1 flex items-center gap-2 break-all text-sm text-slate-600">
                  <Mail size={15} className="shrink-0 text-leaf" aria-hidden="true" />
                  <span>{normalized.email || "Email unavailable"}</span>
                </p>
              </div>
            </div>

            <dl className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
              <div className="rounded-2xl bg-sand/60 p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone number</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Phone size={15} className="shrink-0 text-leaf" aria-hidden="true" />
                  <span>{normalized.phone || "Not provided"}</span>
                </dd>
              </div>

              <div className="rounded-2xl bg-sand/60 p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Account role</dt>
                <dd className="mt-1.5 text-sm font-semibold text-slate-800">
                  {getRoleLabel(normalized.role)}
                </dd>
              </div>

              <div className="rounded-2xl bg-sand/60 p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Email verification</dt>
                <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <ShieldCheck size={15} className="shrink-0 text-leaf" aria-hidden="true" />
                  <span>{firebaseUser?.emailVerified ? "Verified" : "Unverified"}</span>
                </dd>
              </div>

              <div className="rounded-2xl bg-sand/60 p-4">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Account activity</dt>
                <dd className="mt-1.5 text-sm font-semibold text-slate-800">
                  {createdLabel ? `Joined ${createdLabel}` : "Joined date unavailable"}
                  {updatedLabel ? ` · Updated ${updatedLabel}` : ""}
                </dd>
              </div>
            </dl>
          </section>

          <aside className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-forest">Quick actions</h2>
            <p className="text-sm leading-6 text-slate-600">
              {canSell
                ? "Your account can browse materials and publish surplus listings for nearby pickup."
                : "Your account is currently set to Buyer. Switch to Seller or Both in Edit profile to publish listings."}
            </p>
            <Link to="/materials" className="btn-outline w-full justify-center">
              <Search size={16} aria-hidden="true" />
              <span>Browse materials</span>
            </Link>
            {canSell ? (
              <Link to="/listings/new" className="btn-primary w-full justify-center">
                <PlusCircle size={16} aria-hidden="true" />
                <span>Create a listing</span>
              </Link>
            ) : (
              <button type="button" onClick={startEditing} className="btn-primary w-full justify-center">
                <Edit3 size={16} aria-hidden="true" />
                <span>Switch to seller role</span>
              </button>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
