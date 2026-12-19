import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { apiRequest } from "../../lib/api.js";

export default function ListingFormPage() {
  const { firebaseUser, profile, profileLoading, profileError, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "Other", quantity: "1", unit: "piece", condition: "Good", price: "0", isFree: false, address: "" });
  function change(e) { const { name, value, type, checked } = e.target; setForm(f => ({ ...f, [name]: type === "checkbox" ? checked : value })); }
  async function submit(e) { e.preventDefault(); setSaving(true); setError(""); try { const token = await firebaseUser.getIdToken(); const item = await apiRequest("/listings", { method: "POST", token, body: { ...form, quantity: Number(form.quantity), price: form.isFree ? 0 : Number(form.price) } }); navigate(`/materials/${item.id}`); } catch (e) { setError(e.message); } finally { setSaving(false); } }
  if (profileLoading) return <div className="container-shell py-16 text-center text-slate-600">Loading your seller profile…</div>;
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
  return <div className="container-shell max-w-3xl py-12"><p className="eyebrow !text-leaf">Seller workspace</p><h1 className="section-title">Create a listing</h1><form className="mt-8 grid gap-5 rounded-3xl bg-white p-6 shadow-sm sm:grid-cols-2" onSubmit={submit}>
    <label className="sm:col-span-2">Material name<input className="field mt-2" name="title" value={form.title} onChange={change} required maxLength="160"/></label>
    <label className="sm:col-span-2">Description<textarea className="field mt-2 min-h-28" name="description" value={form.description} onChange={change} required maxLength="5000"/></label>
    <label>Category<select className="field mt-2" name="category" value={form.category} onChange={change}>{["Bricks","Cement","Steel","Timber","Tiles","Sand","Aggregate","Doors and windows","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Condition<select className="field mt-2" name="condition" value={form.condition} onChange={change}>{["New","Like new","Good","Used","Needs repair"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Quantity<input className="field mt-2" type="number" min="0.001" step="0.001" name="quantity" value={form.quantity} onChange={change} required/></label>
    <label>Unit<input className="field mt-2" name="unit" value={form.unit} onChange={change} required/></label>
    <label className="flex items-center gap-2"><input type="checkbox" name="isFree" checked={form.isFree} onChange={change}/> This material is free</label>
    {!form.isFree&&<label>Price (৳)<input className="field mt-2" type="number" min="0" step="0.01" name="price" value={form.price} onChange={change}/></label>}
    <label className="sm:col-span-2">Pickup address<input className="field mt-2" name="address" value={form.address} onChange={change} maxLength="500"/></label>
    {error&&<p className="notice sm:col-span-2">{error}</p>}
    <div className="flex gap-3 sm:col-span-2"><button disabled={saving} className="btn-primary">{saving?"Publishing…":"Publish listing"}</button><button type="button" className="btn-outline" onClick={()=>navigate(-1)}>Cancel</button></div>
  </form></div>;
}
