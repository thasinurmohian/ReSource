import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, MapPin, Package } from "lucide-react";
import { apiRequest } from "../../lib/api.js";

export default function ListingsPage() {
  const [query,setQuery]=useState(""); const [items,setItems]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  async function load(q="") {
    setLoading(true); setError("");
    try { const data=await apiRequest(`/listings${q?`?q=${encodeURIComponent(q)}`:""}`); setItems(Array.isArray(data)?data:(data.data||[])); }
    catch(e){setError(e.message);setItems([]);} finally{setLoading(false);}
  }
  useEffect(()=>{load();},[]);
  return <div className="container-shell py-12">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="eyebrow !text-leaf">Marketplace</p><h1 className="section-title">Find materials</h1><p className="mt-2 text-slate-600">Browse materials listed by the ReSource community.</p></div>
      <form className="flex w-full max-w-md gap-2" onSubmit={e=>{e.preventDefault();load(query);}}><div className="relative flex-1"><Search className="absolute left-3 top-3.5 text-slate-400" size={18}/><input className="field !pl-10" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search bricks, timber, tiles…"/></div><button className="btn-primary">Search</button></form>
    </div>
    {loading?<p className="py-16 text-center text-slate-500">Loading materials…</p>:error?<div className="notice mt-8">{error}<p className="mt-1 text-sm">Check that the backend is running and the database is configured.</p><button className="mt-3 underline" onClick={()=>load(query)}>Try again</button></div>:items.length===0?<div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center"><Package className="mx-auto text-leaf" size={34}/><h2 className="mt-3 text-xl font-bold">No materials found yet</h2><p className="mt-2 text-slate-500">Try another search or check back later.</p></div>:
      <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=><Link to={`/materials/${item.id}`} key={item.id} className="material-card"><div className="flex h-40 items-center justify-center bg-emerald-50 text-5xl">🧱</div><div className="p-5"><div className="flex items-start justify-between gap-3"><h2 className="font-bold text-forest">{item.title}</h2><span className="price-tag">{item.is_free||item.isFree?"Free":`৳${item.price}`}</span></div><p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p><div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span>{item.category} · {item.condition}</span><span className="flex items-center gap-1"><MapPin size={13}/>{item.address||"Location not set"}</span></div></div></Link>)}</div>}
  </div>;
}
