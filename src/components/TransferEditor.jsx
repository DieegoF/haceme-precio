import React, { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { supabase } from "../lib/supabase.js";

// Alias o CVU para que te paguen por transferencia. El titular lo ve solo quien elige transferir en un pedido.
// Esas ventas no pagan comisión. Vos confirmás que te llegó desde Pedidos («Recibido»).
export default function TransferEditor({ seller, onSaved }) {
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    supabase.from("store_transfer").select("alias, holder").eq("seller_id", seller.id).maybeSingle()
      .then(({ data }) => setF({ alias: data?.alias || "", holder: data?.holder || "", had: Boolean(data) }));
  }, [seller.id]);
  if (!f) return null;

  const save = async (e) => {
    e.preventDefault(); setMsg("");
    const alias = f.alias.trim(), holder = f.holder.trim();
    const { error } = !alias && f.had
      ? await supabase.from("store_transfer").delete().eq("seller_id", seller.id)
      : await supabase.from("store_transfer").upsert({ seller_id: seller.id, alias, holder, updated_at: new Date().toISOString() });
    if (error) return setMsg("Revisá los datos: el alias o CVU de 6 a 40 caracteres y el nombre del titular.");
    setF((x) => ({ ...x, had: Boolean(alias) }));
    setMsg(alias ? "Listo ✓ Tus clientes ya pueden elegir transferencia." : "Listo ✓ Sacamos la transferencia.");
    onSaved?.();
  };
  const input = "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base outline-none focus:border-zinc-900";
  return (
    <form onSubmit={save} className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-zinc-200">
      <p className="flex items-center gap-2 text-[15px] font-bold"><Landmark size={18} /> Cobrar por transferencia</p>
      <p className="mt-1 text-[12px] text-zinc-500">Tu cliente ve el alias en el pedido y te avisa cuando transfiere. Revisá que la plata esté en tu cuenta antes de entregar: nunca te guíes por capturas. Sin comisión.</p>
      <label className="mt-3 block text-sm font-semibold" htmlFor="tr-alias">Alias o CVU</label>
      <input id="tr-alias" value={f.alias} maxLength={40} onChange={(e) => setF((x) => ({ ...x, alias: e.target.value }))} placeholder="Ej: mi.tienda.mp" className={input} />
      <label className="mt-3 block text-sm font-semibold" htmlFor="tr-holder">Titular de la cuenta</label>
      <input id="tr-holder" value={f.holder} maxLength={60} onChange={(e) => setF((x) => ({ ...x, holder: e.target.value }))} placeholder="Como aparece en el banco" className={input} />
      {msg && <p className="mt-2 text-[13px] font-semibold text-zinc-700">{msg}</p>}
      <button className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-ink text-[15px] font-semibold text-white">Guardar</button>
      <p className="mt-2 text-[11px] text-zinc-500">Para no ofrecer más transferencia, borrá el alias y guardá.</p>
    </form>
  );
}
