import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { fmt } from "../../lib/format.js";
import { gratisCommission, COMMISSION_PCT, BASICO_MES } from "../../lib/plans.js";
import { methodShare } from "../../lib/sales.js";

const METHODS = [
  ["mercadopago", "Mercado Pago", "#1B3390"],
  ["efectivo", "Efectivo", "#2443B5"],
  ["transferencia", "Transferencia", "#A3B3EC"],
];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// «Tus ventas»: lo cobrado este mes por medio de pago y barras apiladas de los últimos 6 meses.
export default function SalesByMethod({ plan }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { supabase.rpc("sales_by_method").then(({ data }) => setRows(data || [])); }, []);
  if (!rows) return null;
  const cur = rows[rows.length - 1] || {};
  const share = methodShare(cur);
  const max = Math.max(1, ...rows.map((r) => r.mercadopago + r.efectivo + r.transferencia + r.sin_dato));
  const fee = gratisCommission(cur.mercadopago || 0);
  const feeFromJan = Math.round(((cur.mercadopago || 0) * COMMISSION_PCT) / 100);

  return (
    <section className="mt-4 rounded-3xl bg-white p-4 ring-1 ring-zinc-200">
      <h2 className="font-display text-lg font-extrabold">Tus ventas</h2>
      <p className="text-[13px] text-zinc-500">Pedidos confirmados o entregados, por cómo te pagaron.</p>
      <p className="mt-2 font-display text-3xl font-black">{fmt(share.total)}</p>
      <p className="text-[12px] text-zinc-500">este mes</p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {METHODS.map(([k, label, color]) => (
          <div key={k} className="rounded-2xl bg-zinc-50 p-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />{label}</p>
            <p className="mt-1 text-[17px] font-extrabold">{share.pct[k]}%</p>
            <p className="text-[11px] text-zinc-500">{fmt(cur[k] || 0)}</p>
          </div>
        ))}
      </div>
      {cur.sin_dato > 0 && <p className="mt-2 text-[11px] text-zinc-500">{fmt(cur.sin_dato)} sin dato del medio de pago (al marcar «Ya lo entregué» te preguntamos cómo te pagaron).</p>}

      <div className="mt-4 flex h-32 items-end gap-2" role="img" aria-label="Ventas de los últimos 6 meses por medio de pago">
        {rows.map((r, n) => {
          const last = n === rows.length - 1;
          return (
            <div key={r.month} className="flex flex-1 flex-col items-center gap-1">
              <div className={`flex w-full flex-col-reverse overflow-hidden rounded-lg ${last ? "ring-2 ring-ink" : ""}`} style={{ height: `${Math.max(4, ((r.mercadopago + r.efectivo + r.transferencia + r.sin_dato) / max) * 100)}px` }}>
                {METHODS.map(([k, , color]) => r[k] > 0 && <span key={k} style={{ backgroundColor: color, flexGrow: r[k] }} />)}
                {r.sin_dato > 0 && <span className="bg-zinc-200" style={{ flexGrow: r.sin_dato }} />}
              </div>
              <span className={`text-[11px] ${last ? "font-bold" : "text-zinc-500"}`}>{MONTHS[Number(r.month.slice(5)) - 1]}</span>
            </div>
          );
        })}
      </div>

      {plan === "gratis" && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-3 text-[13px] text-amber-900 ring-1 ring-amber-200">
          <p className="font-bold">Comisión de este mes: {fmt(fee)}</p>
          <p className="mt-0.5">{fee === 0 && feeFromJan > 0 ? `Sin comisión hasta fin de año. Desde enero serían ${fmt(feeFromJan)} (${COMMISSION_PCT}% de lo cobrado con Mercado Pago).` : `${COMMISSION_PCT}% de lo cobrado con Mercado Pago.`} Con el Básico pagás {fmt(BASICO_MES)} fijos y 0% de comisión.</p>
        </div>
      )}
    </section>
  );
}
