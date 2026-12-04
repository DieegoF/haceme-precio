import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { fmt } from "../../lib/format.js";
import { COMMISSION_PCT, BASICO_MES, basicoVsGratis } from "../../lib/plans.js";

// «Comisión de este mes» (solo plan Gratis): lo cobrado con Mercado Pago en la app y la comisión real retenida.
// Hasta fin de 2026 la comisión es $0; muestra cuánto sería desde enero y si le conviene el Básico.
export default function CommissionCard() {
  const [d, setD] = useState(null);
  useEffect(() => { supabase.rpc("mp_month_summary").then(({ data }) => setD(data || null)); }, []);
  if (!d || !d.count) return null;
  const cmp = basicoVsGratis(d.collected);
  return (
    <section className="mt-4 rounded-2xl bg-amber-50 p-4 text-[13px] text-amber-950 ring-1 ring-amber-200">
      <p className="font-bold">Comisión de este mes: {fmt(d.fee)}</p>
      <p className="mt-0.5">Cobraste {fmt(d.collected)} con Mercado Pago en la app ({d.count} {d.count === 1 ? "venta" : "ventas"}).
        {d.fee === 0 ? ` Sin comisión hasta fin de año; desde enero serían ${fmt(cmp.fee)} (${COMMISSION_PCT}%).` : ""}</p>
      {cmp.best === "basico" && <p className="mt-1 font-semibold">Con el Básico ({fmt(BASICO_MES)} fijos, 0% de comisión) ahorrarías {fmt(cmp.diff)} por mes.</p>}
    </section>
  );
}
