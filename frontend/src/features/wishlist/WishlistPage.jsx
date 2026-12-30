import { Link } from "react-router-dom";
import { Heart, MapPin, Search, Trash2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { useWishlist } from "./WishlistContext.jsx";

export default function WishlistPage() {
  const { firebaseUser } = useAuth();
  const { items, removeItem } = useWishlist();

  return (
    <div className="container-shell py-10 sm:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow !text-leaf">Saved Materials</p>
          <h1 className="section-title">Your wishlist</h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Keep track of construction materials you want to revisit or compare before contacting sellers.
          </p>
        </div>
        <Link to="/materials" className="btn-outline self-start sm:self-auto">
          <Search size={16} aria-hidden="true" />
          <span>Browse materials</span>
        </Link>
      </div>

      <p className="mt-5 rounded-2xl border border-emerald-950/10 bg-white px-4 py-3 text-xs text-slate-600">
        Saved items are stored locally in this browser{" "}
        {firebaseUser ? `for ${firebaseUser.email}` : "(sign in to keep separate saved lists per account)"} until a backend favorites endpoint is connected.
      </p>

      {items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center sm:p-12">
          <Heart className="mx-auto text-leaf" size={34} aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-forest">Your wishlist is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Tap the Save button on any material card or listing detail page to keep it here for quick pickup comparison.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/materials" className="btn-primary">
              Explore materials
            </Link>
            <Link to="/nearby" className="btn-outline">
              Find within 1 km
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item => (
            <article key={item.id} className="material-card flex flex-col justify-between">
              <Link to={`/materials/${item.id}`} className="block flex-1">
                <div className="flex h-36 items-center justify-center bg-emerald-50 text-4xl" aria-hidden="true">
                  🧱
                </div>
                <div className="p-5 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-bold text-forest">{item.title}</h2>
                    <span className="price-tag">{item.is_free ? "Free" : `৳${item.price}`}</span>
                  </div>
                  {item.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {item.category}
                      {item.condition ? ` · ${item.condition}` : ""}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin size={13} aria-hidden="true" />
                      {item.address || "Location unspecified"}
                    </span>
                  </div>
                </div>
              </Link>

              <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
                <Link to={`/materials/${item.id}`} className="text-xs font-bold text-leaf hover:underline">
                  View listing
                </Link>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  aria-label={`Remove ${item.title} from wishlist`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
