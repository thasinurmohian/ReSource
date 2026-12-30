import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Recycle,
  Search,
  PlusCircle,
  UserCircle,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  RefreshCw,
  User,
  MapPin,
  ClipboardList,
  Heart,
  MessageSquare,
  Bell,
  LayoutDashboard,
  History
} from "lucide-react";
import { useAuth } from "../features/auth/AuthContext.jsx";
import { normalizeProfile } from "../features/profile/profileHelpers.js";
import { useWishlist } from "../features/wishlist/WishlistContext.jsx";

export default function SiteLayout() {
  const { firebaseUser, profile, profileLoading, profileError, refreshProfile, logout } = useAuth();
  const { count: wishlistCount } = useWishlist();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const location = useLocation();
  const menuButtonRef = useRef(null);

  const canShowAuthNav = Boolean(profile || firebaseUser);
  const normalizedProfile = normalizeProfile(profile, firebaseUser);
  const accountLabel = normalizedProfile.displayName || firebaseUser?.displayName || firebaseUser?.email || "Account";

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setLogoutError("");
    try {
      await logout();
      setMobileMenuOpen(false);
    } catch (err) {
      setLogoutError(err.message);
    }
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-sand text-slate-800">
      <header className="sticky top-0 z-20 border-b border-emerald-950/10 bg-white/95 backdrop-blur">
        <div className="container-shell flex h-16 items-center justify-between gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 rounded-lg"
          >
            <span className="rounded-xl bg-forest p-2 text-white">
              <Recycle size={20} aria-hidden="true" />
            </span>
            <span>ReSource</span>
          </Link>

          <nav className="hidden items-center gap-3 lg:flex xl:gap-5" aria-label="Primary navigation">
            <NavLink to="/materials" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
              <Search size={16} aria-hidden="true" />
              <span>Browse</span>
            </NavLink>
            <NavLink to="/nearby" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
              <MapPin size={16} aria-hidden="true" />
              <span>Nearby (1 km)</span>
            </NavLink>
            <NavLink to="/wishlist" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
              <Heart size={16} aria-hidden="true" />
              <span>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ""}</span>
            </NavLink>
            {canShowAuthNav && (
              <>
                <NavLink to="/dashboard" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
                  <LayoutDashboard size={16} aria-hidden="true" />
                  <span>Dashboard</span>
                </NavLink>
                <NavLink to="/requests" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
                  <ClipboardList size={16} aria-hidden="true" />
                  <span>Requests</span>
                </NavLink>
                <NavLink to="/messages" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
                  <MessageSquare size={16} aria-hidden="true" />
                  <span>Messages</span>
                </NavLink>
                <NavLink to="/listings/new" className="nav-link whitespace-nowrap rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf">
                  <PlusCircle size={16} aria-hidden="true" />
                  <span>Sell</span>
                </NavLink>
              </>
            )}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {firebaseUser ? (
              <>
                <NavLink
                  to="/notifications"
                  className="btn-outline !px-3 !py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  aria-label="Notifications"
                  title="Notifications"
                >
                  <Bell size={16} aria-hidden="true" />
                </NavLink>
                <NavLink
                  to="/profile"
                  className="nav-link max-w-[170px] rounded-xl border border-slate-200 bg-white px-3 py-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  title={accountLabel}
                >
                  <User size={16} className="shrink-0 text-leaf" aria-hidden="true" />
                  <span className="truncate">{accountLabel}</span>
                </NavLink>
                <button
                  type="button"
                  className="btn-outline !px-3 !py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Link className="btn-outline !px-4 !py-2" to="/register">
                  Create account
                </Link>
                <Link className="btn-primary !px-4 !py-2" to="/login">
                  <UserCircle size={16} aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              </>
            )}
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf lg:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileMenuOpen(open => !open)}
          >
            {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="border-t border-emerald-950/10 bg-white lg:hidden"
          >
            <div className="container-shell flex flex-col gap-1.5 py-4">
              <NavLink
                to="/materials"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                    isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                  }`
                }
              >
                <Search size={17} aria-hidden="true" />
                <span>Browse materials</span>
              </NavLink>

              <NavLink
                to="/nearby"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                    isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                  }`
                }
              >
                <MapPin size={17} aria-hidden="true" />
                <span>Nearby (1 km)</span>
              </NavLink>

              <NavLink
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                    isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                  }`
                }
              >
                <Heart size={17} aria-hidden="true" />
                <span>Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ""}</span>
              </NavLink>

              {canShowAuthNav && (
                <>
                  <NavLink
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <LayoutDashboard size={17} aria-hidden="true" />
                    <span>Dashboard</span>
                  </NavLink>
                  <NavLink
                    to="/requests"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <ClipboardList size={17} aria-hidden="true" />
                    <span>Requests</span>
                  </NavLink>
                  <NavLink
                    to="/messages"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <MessageSquare size={17} aria-hidden="true" />
                    <span>Messages</span>
                  </NavLink>
                  <NavLink
                    to="/notifications"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <Bell size={17} aria-hidden="true" />
                    <span>Notifications</span>
                  </NavLink>
                  <NavLink
                    to="/transactions"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <History size={17} aria-hidden="true" />
                    <span>Transaction history</span>
                  </NavLink>
                  <NavLink
                    to="/listings/new"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <PlusCircle size={17} aria-hidden="true" />
                    <span>Sell materials</span>
                  </NavLink>
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf ${
                        isActive ? "bg-emerald-50 text-leaf" : "text-slate-700 hover:bg-slate-50"
                      }`
                    }
                  >
                    <User size={17} aria-hidden="true" />
                    <span>My profile</span>
                  </NavLink>
                </>
              )}

              <div className="mt-2 border-t border-slate-100 pt-3">
                {firebaseUser ? (
                  <div className="flex flex-col gap-2">
                    <div className="truncate px-3 text-sm text-slate-600">
                      Signed in as <strong className="text-slate-800">{accountLabel}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-outline w-full justify-center"
                      onClick={handleLogout}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      className="btn-outline w-full justify-center"
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Register
                    </Link>
                    <Link
                      className="btn-primary w-full justify-center"
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <UserCircle size={16} aria-hidden="true" />
                      <span>Sign in</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      {firebaseUser && profileError && (
        <div className="border-b border-orange-200 bg-orange-50" role="alert">
          <div className="container-shell flex flex-col gap-2 py-3 text-sm text-orange-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 sm:items-center">
              <AlertTriangle size={17} className="mt-0.5 shrink-0 text-orange-700 sm:mt-0" aria-hidden="true" />
              <span>{profileError}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={refreshProfile}
                disabled={profileLoading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-orange-300 bg-white px-3 py-1.5 text-xs font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-60"
              >
                <RefreshCw size={14} className={profileLoading ? "animate-spin" : ""} aria-hidden="true" />
                <span>{profileLoading ? "Retrying…" : "Retry profile sync"}</span>
              </button>
              {location.pathname !== "/profile" && (
                <Link
                  to="/profile"
                  className="inline-flex shrink-0 items-center rounded-lg border border-orange-300 bg-white px-3 py-1.5 text-xs font-semibold text-orange-900 hover:bg-orange-100"
                >
                  Open profile
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {logoutError && (
        <div className="border-b border-orange-200 bg-orange-50" role="alert">
          <div className="container-shell py-2.5 text-sm text-orange-900">{logoutError}</div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-20 border-t border-emerald-950/10 bg-white">
        <div className="container-shell flex flex-col justify-between gap-3 py-8 text-sm text-slate-500 sm:flex-row">
          <span>© {new Date().getFullYear()} ReSource — Give materials a second life.</span>
          <span>Discover locally. Reuse responsibly.</span>
        </div>
      </footer>
    </div>
  );
}
