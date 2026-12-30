import { Link } from "react-router-dom";
import { ArrowRight, Recycle, MapPin, ShieldCheck, Boxes, Trees, LayoutGrid, Wrench } from "lucide-react";

const HERO_MATERIALS = [
  { name: "Bricks", Icon: Boxes },
  { name: "Timber", Icon: Trees },
  { name: "Tiles", Icon: LayoutGrid },
  { name: "Steel", Icon: Wrench }
];

export default function HomePage() {
  return <div>
    <section className="hero-pattern">
      <div className="container-shell grid gap-10 py-20 md:grid-cols-[1.1fr_.9fr] md:items-center md:py-28">
        <div>
          <span className="eyebrow"><Recycle size={15}/> Construction materials, reused</span>
          <h1 className="mt-5 max-w-2xl text-5xl font-black leading-tight tracking-tight text-white md:text-6xl">Build more.<br/><span className="text-emerald-300">Waste less.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-emerald-50/85">Discover useful surplus construction materials from people and businesses nearby. Give quality materials another life.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/materials" className="btn-light">Explore materials <ArrowRight size={17}/></Link>
            <Link to="/register" className="btn-ghost">Join ReSource</Link>
          </div>
        </div>
        <div className="relative">
          <div className="rounded-[2rem] border border-white/20 bg-white/10 p-4 shadow-2xl backdrop-blur">
            <div className="rounded-3xl bg-[#e7e2d4] p-7 text-forest">
              <div className="flex items-center justify-between"><span className="text-sm font-bold uppercase tracking-widest">Reuse marketplace</span><Recycle/></div>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {HERO_MATERIALS.map(({ name, Icon }) => (
                  <div key={name} className="rounded-2xl bg-white p-4">
                    <div className="mb-3 flex h-16 items-center justify-center rounded-xl bg-emerald-50 text-leaf">
                      <Icon size={28} aria-hidden="true" />
                    </div>
                    <b>{name}</b>
                    <p className="text-xs text-slate-500">Available materials</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-white p-3 text-sm"><MapPin size={16}/> Find materials around your area</div>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-5 rounded-2xl bg-white p-4 shadow-xl"><div className="flex items-center gap-2 text-forest"><ShieldCheck/><b>Reuse with confidence</b></div><p className="mt-1 text-xs text-slate-500">Connect directly with sellers</p></div>
        </div>
      </div>
    </section>
    <section className="container-shell py-20">
      <div className="max-w-xl"><p className="eyebrow !text-leaf">How ReSource works</p><h2 className="section-title">A simpler way to find useful materials.</h2></div>
      <div className="mt-9 grid gap-5 md:grid-cols-3">
        {[["01","Discover","Browse available materials and find options that match your project."],["02","Connect","Contact the seller directly to ask questions and discuss the price."],["03","Collect","Visit the pickup location and arrange the purchase or collection."]].map(([n,t,d])=><article className="feature-card" key={n}><span className="text-sm font-black text-leaf">{n}</span><h3 className="mt-4 text-xl font-bold text-forest">{t}</h3><p className="mt-2 leading-7 text-slate-600">{d}</p></article>)}
      </div>
    </section>
  </div>;
}
