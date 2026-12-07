import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink, Play, ShoppingBag, X } from "lucide-react";
import { PLATFORMS, openUrl, playerSrc, previewSrc, thumbSrc } from "../lib/reels.js";

// «Mirá nuestros videos»: fila de tarjetas verticales que se desliza a los costados.
// En la fila solo hay portadas (livianas); el video de verdad se carga de a uno, en el visor.
export default function StoreReels({ reels, store, sellerSlug, className = "" }) {
  const [open, setOpen] = useState(null);
  const row = useRef(null);
  if (!reels?.length) return null;
  const scrollBy = (dir) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className={`min-w-0 ${className}`} aria-label="Videos de la tienda">
      <div className="flex items-end justify-between gap-3 px-4 lg:px-8">
        <div>
          <h2 className="font-display text-xl font-extrabold">Mirá nuestros videos</h2>
          <p className="text-[13px] text-zinc-500">Tocá uno para verlo{reels.length > 2 ? " · deslizá para ver más" : ""}</p>
        </div>
        {reels.length > 3 && (
          <div className="hidden gap-2 sm:flex">
            <button onClick={() => scrollBy(-1)} aria-label="Videos anteriores" className="flex h-9 w-9 items-center justify-center rounded-full bg-white ring-1 ring-zinc-200"><ChevronLeft size={18} /></button>
            <button onClick={() => scrollBy(1)} aria-label="Más videos" className="flex h-9 w-9 items-center justify-center rounded-full bg-white ring-1 ring-zinc-200"><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <ul ref={row} className="mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-5 pt-1 lg:scroll-px-8 lg:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {reels.map((r, i) => (
          <li key={r.id} className="w-[40%] max-w-[210px] shrink-0 snap-start sm:w-[190px]">
            <button onClick={() => setOpen(i)} aria-label={`Ver video ${i + 1}${r.title ? `: ${r.title}` : ""}`}
              className="group relative block aspect-[9/16] w-full overflow-hidden rounded-2xl bg-ink text-left shadow-[0_10px_24px_-12px_rgba(0,0,0,0.45)] ring-1 ring-black/5 transition active:scale-[0.97]">
              <ReelThumb reel={r} color={store?.color} />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10" />
              <PlatformTag platform={r.platform} className="absolute left-2 top-2" />
              <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-lg transition group-hover:scale-110">
                <Play size={20} className="ml-0.5" fill="currentColor" />
              </span>
              {(r.title || r.product) && (
                <span className="absolute inset-x-2 bottom-2 text-white">
                  {r.product && <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-ink"><ShoppingBag size={10} /> Producto</span>}
                  {r.title && <span className="line-clamp-2 block text-[12px] font-semibold leading-snug drop-shadow">{r.title}</span>}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <ReelViewer reels={reels} index={open} onIndex={setOpen} onClose={() => setOpen(null)} store={store} sellerSlug={sellerSlug} />}
    </section>
  );
}

export function PlatformTag({ platform, className = "" }) {
  return (
    <span className={`rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur ${className}`}>
      {PLATFORMS[platform]?.name || "Video"}
    </span>
  );
}

// Portada de la tarjeta (sin reproducir).
// - TikTok: la imagen de portada que pide nuestro servidor (las de la red vencen).
// - Instagram no da imagen de portada sin token: mostramos el embed oficial quieto, recortado al video.
// - Si algo falla: el reproductor de TikTok en pausa, y si tampoco, el color de la tienda.
export function ReelThumb({ reel, color = "#1C1B19", className = "" }) {
  const [failed, setFailed] = useState(false);
  const src = reel.platform === "tiktok" ? thumbSrc(reel) : null;
  if (reel.platform === "instagram") return <IgPreview reel={reel} className={className} />;
  if (failed || !src) {
    const still = previewSrc(reel);
    return (
      <span className={`absolute inset-0 overflow-hidden ${className}`} style={{ background: `linear-gradient(160deg, ${color} 0%, #1C1B19 100%)` }}>
        {still && <iframe src={still} title="" aria-hidden="true" tabIndex={-1} loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full border-0" />}
      </span>
    );
  }
  return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className={`absolute inset-0 h-full w-full object-cover ${className}`} />;
}

// Dentro del embed de Instagram (326 px de ancho) el video vertical ocupa este recuadro:
const IG = { width: 326, height: 720, box: { left: 53, top: 54, w: 219, h: 388 } };
function IgPreview({ reel, className = "" }) {
  const ref = useRef(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const src = playerSrc(reel);
  let style = { display: "none" };
  if (size?.h) {
    // Escalamos para que el video llene la tarjeta (un poco de más, para que no asomen bordes) y lo centramos.
    const k = Math.max(size.h / IG.box.h, size.w / IG.box.w) * 1.06;
    const left = (size.w - IG.box.w * k) / 2 - IG.box.left * k;
    const top = (size.h - IG.box.h * k) / 2 - IG.box.top * k;
    style = { width: IG.width, height: IG.height, transform: `translate(${left}px, ${top}px) scale(${k})`, transformOrigin: "0 0" };
  }
  return (
    <span ref={ref} className={`absolute inset-0 overflow-hidden bg-zinc-900 ${className}`}>
      {src && <iframe src={src} title="" aria-hidden="true" tabIndex={-1} loading="lazy" scrolling="no"
        className="pointer-events-none absolute left-0 top-0 border-0 bg-black" style={style} />}
    </span>
  );
}

// Visor a pantalla completa: un video a la vez, con flechas, deslizar (arriba y abajo del video) y teclado.
function ReelViewer({ reels, index, onIndex, onClose, store, sellerSlug }) {
  const reel = reels[index];
  const go = useCallback((d) => { const n = index + d; if (n >= 0 && n < reels.length) onIndex(n); }, [index, reels.length, onIndex]);
  const touch = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [go, onClose]);

  // El video (iframe) se queda con los toques que caen encima; el gesto se toma en el resto de la pantalla.
  const swipe = {
    onTouchStart: (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; },
    onTouchEnd: (e) => {
      if (!touch.current) return;
      const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
    },
  };
  const src = playerSrc(reel);
  const arrow = "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-lg disabled:opacity-0";

  return (
    <div role="dialog" aria-modal="true" aria-label="Video de la tienda" className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white" {...swipe}>
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <span className="text-[13px] font-semibold tabular-nums text-white/80">{index + 1} de {reels.length}</span>
        <button onClick={onClose} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15"><X size={20} /></button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-3">
        <div className="relative h-full max-h-[calc((100vw-24px)*16/9)]" style={{ aspectRatio: "9 / 16" }}>
          <div className="h-full w-full overflow-hidden rounded-2xl bg-zinc-900">
            {src ? (
              <iframe key={reel.id} src={src} title={reel.title || `Video de ${PLATFORMS[reel.platform]?.name}`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen
                className={`h-full w-full border-0 ${reel.platform === "instagram" ? "bg-white" : "bg-black"}`} />
            ) : <p className="p-6 text-center text-sm text-white/70">No pudimos cargar este video.</p>}
          </div>
          <button onClick={() => go(-1)} disabled={index === 0} aria-label="Video anterior" className={`${arrow} left-2 sm:-left-16`}><ChevronLeft size={22} /></button>
          <button onClick={() => go(1)} disabled={index === reels.length - 1} aria-label="Video siguiente" className={`${arrow} right-2 sm:-right-16`}><ChevronRight size={22} /></button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        {reels.length > 1 && (
          <div className="mb-3 flex justify-center gap-1.5" aria-hidden="true">
            {reels.map((r, i) => <span key={r.id} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/35"}`} />)}
          </div>
        )}
        {reel.product && (
          <Link to={`/${sellerSlug}/${reel.product.slug}`} onClick={onClose} style={{ backgroundColor: store?.color }}
            className="flex min-h-[48px] items-center gap-3 rounded-2xl px-3 py-2 text-white">
            {reel.product.photos?.[0] && <img src={reel.product.photos[0]} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />}
            <span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold opacity-85">Lo que se ve en el video</span><span className="block truncate text-[14px] font-bold">{reel.product.title}</span></span>
            <span className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-[13px] font-bold text-ink">Ver</span>
          </Link>
        )}
        <a href={openUrl(reel)} target="_blank" rel="noreferrer" className="mt-2 flex items-center justify-center gap-1 py-1 text-[12px] font-semibold text-white/70">
          Ver en {PLATFORMS[reel.platform]?.name} <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
