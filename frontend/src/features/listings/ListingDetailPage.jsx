import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MapPin, ArrowLeft } from "lucide-react";
import { apiRequest } from "../../lib/api.js";

export default function ListingDetailPage() {
  const {id}=useParams(); const [item,setItem]=useState(null); const [error,setError]=useState("");
  useEffect(()=>{apiRequest(`/listings/${id}`).then(setItem).catch(e=>setError(e.message));},[id]);
  if(error)return <div className="container-shell py-16"><p className="notice">{error}</p><Link className="mt-4 inline-block underline" to="/materials">Back to materials</Link></div>;
  if(!item)return <div className="container-shell py-16">Loading material…</div>;
  return <div className="container-shell py-12"><Link to="/materials" className="inline-flex items-center gap-2 text-sm text-leaf"><ArrowLeft size={16}/> Back to materials</Link><div className="mt-7 grid gap-9 md:grid-cols-2"><div className="flex min-h-80 items-center justify-center rounded-3xl bg-emerald-50 text-8xl">🧱</div><div><span className="eyebrow !text-leaf">{item.category}</span><h1 className="mt-3 text-4xl font-black text-forest">{item.title}</h1><p className="mt-4 leading-7 text-slate-600">{item.description}</p><div className="mt-6 rounded-2xl bg-white p-5 shadow-sm"><div className="text-2xl font-extrabold text-forest">{item.is_free||item.isFree?"Free":`৳${item.price}`}</div><p className="mt-2 text-sm text-slate-600">Quantity: {item.quantity} {item.unit}</p><p className="text-sm text-slate-600">Condition: {item.condition}</p><p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><MapPin size={16}/>{item.address||"Pickup location not provided"}</p><p className="mt-4 text-sm text-slate-500">Seller: {item.seller_name||"ReSource seller"}</p></div><p className="mt-4 text-sm text-slate-500">Contact the seller directly to discuss availability, price, and pickup arrangements.</p></div></div></div>;
}
