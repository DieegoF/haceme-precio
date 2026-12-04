import React, { useState } from "react";
import { ChevronDown, Truck, Zap, Lock, Wallet, Banknote, Landmark } from "lucide-react";
import { activePromo, countdown, countdownParts } from "../lib/promo.js";
import { useNow } from "../lib/offers.js";
import { fmt } from "../lib/format.js";

// Promo con cuenta regresiva (se oculta sola cuando vence). La fecha de fin es la real que carga el vendedor.
// big: tarjeta destacada arriba de los productos, con cajas de tiempo y botón para ver lo que entra.
export function PromoBanner({ store, className = "", big = false, onSee }) {
  const now = useNow(1000);
  const promo = activePromo(store, now);
  if (!promo) return null;
  if (big) {
    const t = countdownParts(promo.ends_at, now);
    const box = (n, l) => (
      <span className="flex min-w-[56px] flex-1 flex-col items-center rounded-xl bg-white px-1 py-1.5 text-ink">
        <b className="font-display text-2xl font-extrabold leading-none tabular-nums">{String(n).padStart(2, "0")}</b>
        <span className="mt-0.5 text-[9px] font-bold tracking-wider text-zinc-500">{l}</span>
      </span>
    );
    return (
      <section className={`relative overflow-hidden rounded-3xl p-4 text-white ${className}`} style={{ backgroundColor: store.color }}>
        {promo.pct && <span aria-hidden="true" className="absolute right-3 top-3 rotate-6 rounded-xl border-[1.5px] border-ink bg-[#FFD731] px-2.5 py-1 font-marker text-xl text-ink">-{promo.pct}%</span>}
        <p className="flex items-center gap-1 text-[12px] font-bold uppercase tracking-wider opacity-90"><Zap size={14} /> Promo de la semana</p>
        <p className="mt-1 pr-20 font-display text-2xl font-extrabold leading-tight">{promo.text}</p>
        {promo.scope !== "Todo" && <p className="text-[13px] opacity-90">en {promo.scope}</p>}
        <p className="mt-3 text-[12px] font-semibold opacity-90">Termina en</p>
        <div className="mt-1 flex gap-1.5">{box(t.d, "DÍAS")}{box(t.h, "HORAS")}{box(t.m, "MIN")}{box(t.s, "SEG")}</div>
        {onSee && <button onClick={() => onSee(promo.scope)} className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-white text-[15px] font-semibold text-ink">{promo.scope === "Todo" ? "Ver los productos" : `Ver ${promo.scope.toLowerCase()}`}</button>}
      </section>
    );
  }
  return (
    <div className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-white lg:max-w-xl ${className}`} style={{ backgroundColor: store.color }}>
      <Zap size={18} className="shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] font-bold leading-tight">{promo.text}
        {promo.scope !== "Todo" && <span className="block text-[11px] font-medium opacity-90">en {promo.scope}</span>}</p>
      <span className="shrink-0 rounded-lg bg-black/20 px-2 py-1 font-mono text-[13px] font-bold tabular-nums">{countdown(promo.ends_at, now)}</span>
    </div>
  );
}

// Línea chica en la tarjeta de producto: «Promo · termina en 3 d» (o en horas el último día).
export function PromoEnds({ store }) {
  const promo = activePromo(store);
  if (!promo) return null;
  const t = countdownParts(promo.ends_at, Date.now());
  return <p className="mt-0.5 text-[11px] font-semibold text-hpred">Promo · termina en {t.d ? `${t.d} d` : t.h ? `${t.h} h` : `${t.m} min`}</p>;
}

export function FreeShipNote({ store, className = "" }) {
  if (!store?.shipping_enabled || !store.free_ship_from) return null;
  return <p className={`flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700 ${className}`}><Truck size={14} /> Envío gratis desde {fmt(store.free_ship_from)}</p>;
}

// Preguntas frecuentes de la tienda (acordeón).
export function StoreFaq({ store }) {
  const [open, setOpen] = useState(null);
  const faq = store?.faq || [];
  if (!faq.length) return null;
  return (
    <section className="min-w-0">
      <h2 className="font-display text-xl font-extrabold">Preguntas frecuentes</h2>
      <ul className="mt-2 divide-y divide-zinc-100 rounded-2xl ring-1 ring-zinc-200">
        {faq.map((f, i) => (
          <li key={i}>
            <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-3 p-4 text-left text-[14px] font-semibold">
              {f.q} <ChevronDown size={16} className={`shrink-0 transition ${open === i ? "rotate-180" : ""}`} />
            </button>
            {open === i && <p className="whitespace-pre-line px-4 pb-4 text-[14px] text-zinc-600">{f.a}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// «Cómo podés pagar»: solo los medios que la tienda tiene prendidos.
export function HowToPay({ store }) {
  const ways = [
    store.accepts_mp && { icon: Wallet, text: "Mercado Pago", note: "tarjeta, débito o dinero en cuenta" },
    store.accepts_transfer && { icon: Landmark, text: "Transferencia", note: "al alias de la tienda" },
    store.pickup && { icon: Banknote, text: "Efectivo al retirar", note: "en el local" },
  ].filter(Boolean);
  if (!ways.length) return null;
  return (
    <section className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-zinc-200">
      <h2 className="font-display text-[15px] font-extrabold">Cómo podés pagar</h2>
      <ul className="mt-2 space-y-2">
        {ways.map(({ icon: Icon, text, note }) => (
          <li key={text} className="flex items-center gap-2.5 text-[14px]"><Icon size={18} className="shrink-0 text-hpred" /> <span><b>{text}</b> <span className="text-zinc-500">· {note}</span></span></li>
        ))}
      </ul>
      {store.accepts_mp && <p className="mt-3 flex items-center gap-1.5 text-[12px] text-zinc-600"><Lock size={13} /> Con Mercado Pago, tu pago queda protegido.</p>}
    </section>
  );
}
