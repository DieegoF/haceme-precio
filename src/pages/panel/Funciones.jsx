import React, { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Lock } from "lucide-react";
import { supabase } from "../../lib/supabase.js";
import { BrandBar } from "../../components/Brand.jsx";
import PushToggle from "../../components/PushToggle.jsx";
import { FEATURES, isOn, toggle } from "../../lib/features.js";

// Prendé solo lo que usás. Se guarda solo, sin botón Guardar.
export default function Funciones() {
  const { seller, reload } = useOutletContext();
  const [features, setFeatures] = useState(seller.features || {});
  const [err, setErr] = useState("");
  const [openOffers, setOpenOffers] = useState(null);
  const me = { ...seller, features };
  const area = seller.is_store ? "tienda" : "vendedor";

  const flip = async (key, on) => {
    const next = toggle(features, key, on);
    setFeatures(next); setErr("");
    if (key === "offers" && !on) {
      const { count } = await supabase.from("offers").select("id", { count: "exact", head: true })
        .eq("seller_id", seller.id).in("status", ["pendiente", "contraoferta"]);
      setOpenOffers(count || 0);
    } else if (key === "offers") setOpenOffers(null);
    const { error } = await supabase.from("sellers").update({ features: next }).eq("id", seller.id);
    if (error) { setErr("No pudimos guardar el cambio. Probá de nuevo."); setFeatures(features); return; }
    reload?.();
  };

  return (
    <>
      <BrandBar />
      <main className="px-5 pt-6">
        <p className="text-sm text-zinc-500">Mi cuenta</p>
        <h1 className="font-display text-2xl font-extrabold">Funciones</h1>
        <p className="mt-1 text-[14px] text-zinc-600">Prendé solo lo que usás. Lo apagado no aparece en tu panel ni en tu tienda.</p>
        {err && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-800 ring-1 ring-rose-200">{err}</p>}

        {FEATURES.map((g) => (
          <section key={g.group} className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{g.group}</h2>
            <ul className="mt-2 divide-y divide-zinc-100 rounded-2xl bg-white ring-1 ring-zinc-200">
              {g.items.filter((f) => !f.area || f.area === area).map((f) => {
                const locked = f.plan === "Tienda" && !seller.is_store;
                const blocked = f.needs && !isOn(me, f.needs);
                const on = isOn(me, f.key);
                return (
                  <li key={f.key} className={`flex items-center gap-3 px-4 py-3 ${locked || blocked ? "opacity-60" : ""}`}>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">{f.t}</p>
                      {f.d && <p className="text-[12px] text-zinc-500">{f.d}</p>}
                      {blocked && <p className="text-[12px] text-zinc-500">Necesita «Recibir ofertas» prendido.</p>}
                    </div>
                    {locked ? (
                      <Link to="/panel/cuenta#plan" className="flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-700"><Lock size={11} /> Tienda</Link>
                    ) : (
                      <button role="switch" aria-checked={on} aria-label={f.t} disabled={blocked} onClick={() => flip(f.key, !on)}
                        className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-hpred" : "bg-zinc-300"}`}>
                        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {g.group === "Vender" && openOffers > 0 && (
              <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900 ring-1 ring-amber-200">Tenés {openOffers} {openOffers === 1 ? "oferta abierta" : "ofertas abiertas"}: las podés responder hasta que venzan. No entran nuevas.</p>
            )}
          </section>
        ))}

        <section className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Avisos</h2>
          {!seller.is_demo && <PushToggle />}
        </section>
        <p className="mt-6 text-[12px] text-zinc-500">Cobrar con Mercado Pago, envíos, retiro y transferencia se configuran en <Link to="/panel/cuenta" className="underline">Mi cuenta</Link>.</p>
      </main>
    </>
  );
}
