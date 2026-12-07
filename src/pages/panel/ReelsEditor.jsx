import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronDown, Clapperboard, Plus, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase.js";
import { isOn } from "../../lib/features.js";
import { MAX_REELS, PLATFORMS, move, parseReelUrl } from "../../lib/reels.js";
import { PlatformTag, ReelThumb } from "../../components/StoreReels.jsx";

// «Mi cuenta» → Videos de la tienda: el dueño pega links de sus reels o TikToks.
export default function ReelsEditor({ seller, store }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [products, setProducts] = useState([]);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  const load = useCallback(async () => {
    const { data } = await supabase.from("store_reels").select("id, platform, video_id, kind, url, title, product_id, position")
      .eq("seller_id", seller.id).order("position", { ascending: true }).order("created_at", { ascending: true });
    setList(data || []);
  }, [seller.id]);

  useEffect(() => {
    if (!open) return;
    load();
    supabase.from("products").select("id, title").eq("seller_id", seller.id).eq("status", "activa")
      .order("created_at", { ascending: false }).then(({ data }) => setProducts(data || []));
  }, [open, load, seller.id]);

  const add = async () => {
    setMsg(null);
    const parsed = parseReelUrl(link);
    if (!parsed) return setMsg({ ok: false, text: "Ese link no es de un video de Instagram o TikTok. En la app tocá Compartir → Copiar enlace y pegalo acá." });
    setBusy(true);
    let info = null;
    try {
      const r = await fetch(`/api/reels/info?url=${encodeURIComponent(link.trim())}`);
      if (r.ok) info = await r.json();
    } catch { /* sin servidor (compu local): seguimos con lo que sabemos del link */ }
    const reel = info || (parsed.short ? null : { platform: parsed.platform, id: parsed.id, kind: parsed.kind, url: parsed.url });
    if (!reel) { setBusy(false); return setMsg({ ok: false, text: "No pudimos abrir ese link corto. Abrí el video en el navegador y copiá el link completo." }); }
    const position = (list || []).reduce((m, r) => Math.max(m, r.position), -1) + 1;
    const { error } = await supabase.from("store_reels").insert({
      seller_id: seller.id, platform: reel.platform, video_id: reel.id, kind: reel.kind || "reel", url: reel.url,
      title: reel.title ? reel.title.replace(/\s+/g, " ").trim().slice(0, 100) : null, position,
    });
    setBusy(false);
    if (error) {
      const m = error.message || "";
      return setMsg({ ok: false, text: error.code === "23505" ? "Ese video ya está en tu tienda."
        : m.includes("REELS_MAX") ? `Llegaste al máximo de ${MAX_REELS} videos. Borrá uno para sumar otro.`
        : m.includes("DEMO:") ? "En la demo no se pueden cargar videos. Creá tu cuenta gratis para armar tu tienda."
        : "No pudimos guardar el video. Probá de nuevo." });
    }
    setLink("");
    setMsg({ ok: true, text: info && !info.checked ? "Video agregado ✓ (si es privado o lo borraste, no se va a ver)" : "Video agregado ✓" });
    load();
  };

  const update = async (id, patch) => {
    setList((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from("store_reels").update(patch).eq("id", id);
    if (error) { setMsg({ ok: false, text: "No pudimos guardar el cambio." }); load(); }
  };

  const reorder = async (from, to) => {
    const next = move(list, from, to).map((r, i) => ({ ...r, position: i }));
    setList(next);
    const changed = next.filter((r) => list.find((o) => o.id === r.id)?.position !== r.position);
    const results = await Promise.all(changed.map((r) => supabase.from("store_reels").update({ position: r.position }).eq("id", r.id)));
    if (results.some((x) => x.error)) { setMsg({ ok: false, text: "No pudimos cambiar el orden." }); load(); }
  };

  const remove = async (id) => {
    if (!window.confirm("¿Sacar este video de tu tienda? En tu red sigue igual.")) return;
    const { error } = await supabase.from("store_reels").delete().eq("id", id);
    if (error) return setMsg({ ok: false, text: error.message.includes("DEMO:") ? "En la demo no se pueden borrar videos." : "No pudimos borrarlo." });
    setList((l) => l.filter((r) => r.id !== id));
  };

  const input = "w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none focus:border-zinc-900";
  const full = (list?.length || 0) >= MAX_REELS;

  return (
    <section className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-zinc-200">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 text-left">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-hpred"><Clapperboard size={20} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">Videos de tu tienda</span>
          <span className="block text-[13px] text-zinc-600">Tus reels de Instagram y TikTok, abajo de los productos</span>
        </span>
        <ChevronDown size={18} className={open ? "rotate-180" : ""} />
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          {!isOn(seller, "reels") && (
            <p className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900 ring-1 ring-amber-200">
              Los videos están apagados y no se ven en tu tienda. Prendelos en <Link to="/panel/funciones" className="font-semibold underline">Funciones</Link>.
            </p>
          )}
          {seller.is_demo ? (
            <p className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900 ring-1 ring-amber-200">En la demo no se pueden sumar videos. Con tu cuenta pegás el link de tus reels o TikToks y aparecen en tu tienda.</p>
          ) : (
            <>
              <p className="text-[13px] text-zinc-600">En Instagram o TikTok abrí tu video, tocá <b>Compartir → Copiar enlace</b> y pegalo acá. El video tiene que ser público.</p>
              <div className="flex gap-2">
                <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && link.trim() && add()}
                  inputMode="url" placeholder="Pegá el link del video" disabled={full} className={`${input} min-w-0 flex-1`} />
                <button onClick={add} disabled={busy || !link.trim() || full}
                  className="flex shrink-0 items-center gap-1 rounded-xl bg-hpred px-4 text-[14px] font-semibold text-white disabled:opacity-40">
                  <Plus size={16} /> {busy ? "…" : "Sumar"}
                </button>
              </div>
            </>
          )}
          {msg && <p className={`text-[13px] font-semibold ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}

          {list === null ? <p className="py-4 text-center text-[13px] text-zinc-500">Cargando…</p> : list.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 p-4 text-center text-[13px] text-zinc-500 ring-1 ring-zinc-200">Todavía no sumaste videos. Los que muestran el producto puesto o en uso venden más.</p>
          ) : (
            <>
              <p className="text-sm font-semibold">Tus videos <span className="font-normal text-zinc-500">({list.length}/{MAX_REELS}) · en este orden se ven</span></p>
              <ul className="space-y-2">
                {list.map((r, i) => (
                  <li key={r.id} className="flex gap-3 rounded-2xl bg-zinc-50 p-2.5 ring-1 ring-zinc-200">
                    <a href={r.url} target="_blank" rel="noreferrer" className="relative aspect-[9/16] w-14 shrink-0 overflow-hidden rounded-lg bg-ink" aria-label={`Abrir en ${PLATFORMS[r.platform]?.name}`}>
                      <ReelThumb reel={r} color={store?.color} />
                    </a>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <PlatformTag platform={r.platform} />
                        <span className="ml-auto flex gap-1">
                          <button onClick={() => reorder(i, i - 1)} disabled={i === 0} aria-label="Subir" className="rounded-lg p-1.5 text-zinc-500 disabled:opacity-30"><ArrowUp size={16} /></button>
                          <button onClick={() => reorder(i, i + 1)} disabled={i === list.length - 1} aria-label="Bajar" className="rounded-lg p-1.5 text-zinc-500 disabled:opacity-30"><ArrowDown size={16} /></button>
                          <button onClick={() => remove(r.id)} aria-label="Borrar video" className="rounded-lg p-1.5 text-zinc-400"><Trash2 size={16} /></button>
                        </span>
                      </div>
                      <input defaultValue={r.title || ""} maxLength={100} placeholder="Texto corto (opcional)"
                        onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (r.title || null)) update(r.id, { title: v }); }}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[14px] outline-none focus:border-zinc-900" />
                      <select value={r.product_id || ""} onChange={(e) => update(r.id, { product_id: e.target.value || null })}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-[13px] outline-none focus:border-zinc-900">
                        <option value="">Sin producto vinculado</option>
                        {products.map((p) => <option key={p.id} value={p.id}>Muestra: {p.title}</option>)}
                        {r.product_id && !products.some((p) => p.id === r.product_id) && <option value={r.product_id}>(producto pausado o vendido)</option>}
                      </select>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-[12px] text-zinc-500">Si vinculás un producto, abajo del video aparece un botón para ir a comprarlo.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
