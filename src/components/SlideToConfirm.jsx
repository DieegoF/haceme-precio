import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";

// «Deslizá para confirmar»: se arrastra la bolita hasta el final para confirmar algo importante.
// Basado en Slide to Confirm de Kokonut UI (MIT), rehecho sin dependencias nuevas para React 18 + Tailwind 3.
// Pensado para gente que no se lleva bien con los gestos: también funciona tocando dos veces
// (el primer toque avisa, el segundo confirma) y con teclado (Enter o espacio).
const THRESHOLD = 0.85; // cuánto hay que arrastrar para que cuente (85 % del recorrido)
const PAD = 4; // margen entre la bolita y el borde
const ARM_MS = 4000; // tiempo para el segundo toque
const TONES = {
  mp: { track: "bg-[#009EE3] text-white", thumb: "bg-white text-[#009EE3]" },
  ink: { track: "bg-ink text-white", thumb: "bg-white text-ink" },
};

export default function SlideToConfirm({
  label,
  confirmingLabel = "Un momento…",
  doneLabel = "Listo",
  tapHint = "Tocá de nuevo para confirmar",
  onConfirm,
  resetAfter = 2600, // ms para volver al inicio después de confirmar; null = queda en «listo»
  disabled = false,
  tone = "ink",
  className = "",
}) {
  const track = useRef(null);
  const thumb = useRef(null);
  const drag = useRef(null);
  const xRef = useRef(0);
  const alive = useRef(true);
  const armTimer = useRef(null);
  const [x, setXState] = useState(0);
  const [max, setMax] = useState(0);
  const [phase, setPhase] = useState("idle"); // idle | drag | busy | done
  const [armed, setArmed] = useState(false);
  const t = TONES[tone] || TONES.ink;

  const setX = (v) => { xRef.current = v; setXState(v); };
  const measure = useCallback(() => {
    if (!track.current || !thumb.current) return 0;
    const m = Math.max(0, track.current.clientWidth - thumb.current.offsetWidth - PAD * 2);
    setMax(m);
    return m;
  }, []);
  const reset = () => { setPhase("idle"); setX(0); };

  useEffect(() => {
    alive.current = true;
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && track.current) ro.observe(track.current);
    // Si vuelve con «atrás» desde Mercado Pago, la página puede venir congelada en «listo»: la reiniciamos.
    const onShow = (e) => { if (e.persisted) { setPhase("idle"); setX(0); } };
    window.addEventListener("pageshow", onShow);
    return () => { alive.current = false; ro?.disconnect(); window.removeEventListener("pageshow", onShow); clearTimeout(armTimer.current); };
  }, [measure]);

  const confirm = async () => {
    if (disabled || phase === "busy" || phase === "done") return;
    clearTimeout(armTimer.current);
    setArmed(false);
    setX(measure());
    setPhase("busy");
    try {
      await onConfirm?.();
      if (!alive.current) return;
      setPhase("done");
      if (resetAfter != null) setTimeout(() => { if (alive.current) reset(); }, resetAfter);
    } catch {
      if (alive.current) reset(); // si falla, la bolita vuelve al inicio y quien lo usa muestra el error
    }
  };

  const arm = () => {
    setArmed(true);
    clearTimeout(armTimer.current);
    armTimer.current = setTimeout(() => { if (alive.current) setArmed(false); }, ARM_MS);
  };

  const onPointerDown = (e) => {
    if (disabled || phase !== "idle") return;
    drag.current = { from: e.clientX - xRef.current, sx: e.clientX, moved: false, m: measure() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setPhase("drag");
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.sx) > 6) d.moved = true;
    if (d.moved) setX(Math.min(d.m, Math.max(0, e.clientX - d.from)));
  };
  const onPointerUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.moved) { setPhase("idle"); if (armed) confirm(); else arm(); return; }
    if (d.m > 0 && xRef.current >= d.m * THRESHOLD) confirm();
    else reset();
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); confirm(); }
  };

  const progress = max > 0 ? x / max : 0;
  const text = phase === "busy" ? confirmingLabel : phase === "done" ? doneLabel : armed ? tapHint : label;
  const moving = phase === "drag" ? "none" : phase === "busy" ? "transform .25s ease-out" : "transform .45s cubic-bezier(.34,1.56,.64,1)";
  const fill = phase === "drag" ? "none" : phase === "busy" ? "width .25s ease-out" : "width .45s cubic-bezier(.34,1.56,.64,1)";

  return (
    <div
      ref={track}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || phase === "busy" || phase === "done"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; reset(); }}
      onKeyDown={onKeyDown}
      className={`relative flex min-h-[56px] w-full select-none items-center overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${t.track} ${disabled ? "opacity-50" : "cursor-grab active:cursor-grabbing"} ${className}`}
      style={{ touchAction: "pan-y" }}
    >
      {/* Rastro que va dejando la bolita */}
      <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-2xl bg-white/15"
        style={{ width: `${x + 48 + PAD * 2}px`, transition: fill }} />
      <span aria-live="polite"
        className={`pointer-events-none relative z-0 w-full text-center ${phase === "busy" || phase === "done" ? "pl-4 pr-16" : "pl-16 pr-4"} text-[16px] font-semibold leading-tight`}
        style={{ opacity: phase === "drag" ? Math.max(0, 1 - progress * 1.4) : 1, transition: phase === "drag" ? "none" : "opacity .2s" }}>
        {text}
      </span>
      <span ref={thumb} aria-hidden="true"
        className={`absolute left-1 top-1 z-10 flex h-12 w-12 items-center justify-center rounded-xl shadow-sm ${t.thumb} ${armed ? "hp-anim" : ""}`}
        style={{ transform: `translateX(${x}px)`, transition: moving, animation: armed && phase === "idle" ? "hp-nudge 1s ease-in-out infinite" : undefined }}>
        {phase === "busy" ? <Loader2 size={22} className="animate-spin" /> : phase === "done" ? <Check size={22} strokeWidth={3} /> : <ChevronRight size={24} strokeWidth={2.5} />}
      </span>
    </div>
  );
}
