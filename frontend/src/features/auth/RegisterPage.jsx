import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export default function RegisterPage() {
  const { register, firebaseConfigured, firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "buyer" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function change(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
    if (error) setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setBusy(true);
    try {
      await register({ ...form, name: trimmedName, email: trimmedEmail });
      navigate("/materials", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-shell grid min-h-[65vh] max-w-xl place-items-center py-12">
      <form onSubmit={submit} className="w-full rounded-3xl bg-white p-6 shadow-sm sm:p-8" noValidate>
        <p className="eyebrow !text-leaf">Join the community</p>
        <h1 className="mt-2 text-3xl font-black text-forest">Create your account</h1>
        <p className="mt-2 text-sm text-slate-500">
          Register with Firebase Auth and choose how you will use ReSource.
        </p>

        {!firebaseConfigured && (
          <p className="notice mt-5" role="status">
            Firebase configuration is missing. Configure <code>frontend/.env</code> before registering.
          </p>
        )}

        {firebaseUser && !busy && (
          <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
            Currently signed in as <strong>{firebaseUser.email}</strong>.{" "}
            <Link to="/materials" className="font-semibold underline">
              Go to materials
            </Link>
          </p>
        )}

        <label className="mt-6 block text-sm font-semibold text-slate-700" htmlFor="register-name">
          Full name
          <input
            id="register-name"
            className="field mt-2"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={change}
            required
          />
        </label>

        <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="register-email">
          Email
          <input
            id="register-email"
            className="field mt-2"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={change}
            required
          />
        </label>

        <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="register-password">
          Password
          <input
            id="register-password"
            className="field mt-2"
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={6}
            value={form.password}
            onChange={change}
            required
          />
          <span className="mt-1 block text-xs font-normal text-slate-500">Minimum 6 characters.</span>
        </label>

        <label className="mt-4 block text-sm font-semibold text-slate-700" htmlFor="register-role">
          Account type
          <select id="register-role" className="field mt-2" name="role" value={form.role} onChange={change}>
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
            <option value="both">Buyer and seller</option>
          </select>
        </label>

        {error && (
          <p className="notice mt-4" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy || !firebaseConfigured} className="btn-primary mt-6 w-full justify-center">
          {busy ? "Creating account…" : "Create account"}
        </button>

        <p className="mt-5 text-center text-sm text-slate-500">
          Already registered?{" "}
          <Link className="font-bold text-leaf hover:underline" to="/login">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
