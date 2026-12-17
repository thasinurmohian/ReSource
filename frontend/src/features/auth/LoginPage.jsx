import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export default function LoginPage() {
  const { login, firebaseConfigured, firebaseUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "/materials";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setBusy(true);
    try {
      await login(trimmedEmail, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-shell grid min-h-[65vh] max-w-xl place-items-center py-12">
      <form onSubmit={submit} className="w-full rounded-3xl bg-white p-6 shadow-sm sm:p-8" noValidate>
        <p className="eyebrow !text-leaf">Welcome back</p>
        <h1 className="mt-2 text-3xl font-black text-forest">Sign in to ReSource</h1>
        <p className="mt-2 text-sm text-slate-500">Use your Firebase email and password account.</p>

        {!firebaseConfigured && (
          <p className="notice mt-5" role="status">
            Firebase configuration is missing. Copy <code>frontend/.env.example</code> to <code>frontend/.env</code> and add your Firebase web app settings.
          </p>
        )}

        {firebaseUser && (
          <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
            You are already signed in as <strong>{firebaseUser.email}</strong>.{" "}
            <Link to="/materials" className="font-semibold underline">
              Browse materials
            </Link>
          </p>
        )}

        <label className="mt-6 block text-sm font-semibold text-slate-700" htmlFor="login-email">
          Email
          <input
            id="login-email"
            className="field mt-2"
            type="email"
            autoComplete="email"
            value={email}
            onChange={e => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            required
          />
        </label>

        <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="login-password">
          Password
          <input
            id="login-password"
            className="field mt-2"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => {
              setPassword(e.target.value);
              if (error) setError("");
            }}
            required
          />
        </label>

        {error && (
          <p className="notice mt-4" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy || !firebaseConfigured} className="btn-primary mt-6 w-full justify-center">
          {busy ? "Signing in…" : "Sign in"}
        </button>

        <p className="mt-5 text-center text-sm text-slate-500">
          New to ReSource?{" "}
          <Link className="font-bold text-leaf hover:underline" to="/register">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
