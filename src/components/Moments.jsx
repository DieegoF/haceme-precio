import React from "react";

// Animaciones propias chicas (SVG + CSS, sin librerías). Con «reducir movimiento» quedan quietas (.hp-anim).
// El trazo del «$» es el mismo que el splash de index.html.
export const DOLLAR_PATH = "M44 22c-4-6-24-8-26 3-2 12 28 9 26 22-2 11-22 10-27 3M31 10v52";

// Cargando: el «$» de fibrón se dibuja solo, una y otra vez.
export function Loader({ label = "Cargando…", className = "" }) {
  return (
    <div role="status" className={`hp-anim flex flex-col items-center justify-center gap-2 py-16 ${className}`}>
      <svg width="56" height="64" viewBox="0 0 62 72" aria-hidden="true" fill="none" stroke="#2443B5" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d={DOLLAR_PATH} pathLength="100" className="hp-draw" />
      </svg>
      <span className="text-[13px] text-zinc-500">{label}</span>
    </div>
  );
}

// Pantallas vacías: una etiqueta de precio colgada que se hamaca despacio.
export function EmptyTag({ className = "" }) {
  return (
    <svg width="84" height="92" viewBox="0 0 84 92" aria-hidden="true" className={`hp-anim mx-auto ${className}`}>
      <circle cx="42" cy="6" r="4" fill="#1C1B19" />
      <g className="hp-swing" style={{ transformOrigin: "42px 6px" }}>
        <path d="M42 6 30 30M42 6 54 30" stroke="#1C1B19" strokeWidth="2" fill="none" />
        <path d="M24 30h36l6 10v38a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6V40z" fill="#E8ECFA" stroke="#1C1B19" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="42" cy="40" r="3.5" fill="#fff" stroke="#1C1B19" strokeWidth="2" />
        <text x="42" y="72" textAnchor="middle" fontFamily="'Permanent Marker', cursive" fontSize="24" fill="#2443B5">$</text>
      </g>
    </svg>
  );
}

// Pago recibido: círculo verde que aparece con rebote, tilde que se dibuja y una moneda «$» que cae adentro.
export function PaidAnim({ size = 120 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="hp-anim mx-auto block">
      <circle cx="60" cy="64" r="44" fill="#2E7048" stroke="#1C1B19" strokeWidth="3" className="hp-pop-in" style={{ transformOrigin: "60px 64px" }} />
      <path d="M40 65l13 13 27-29" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" pathLength="100" className="hp-draw-once" />
      <g className="hp-coin">
        <circle cx="92" cy="22" r="14" fill="#FFD731" stroke="#1C1B19" strokeWidth="2.5" />
        <text x="92" y="29" textAnchor="middle" fontFamily="'Permanent Marker', cursive" fontSize="18" fill="#1C1B19">$</text>
      </g>
    </svg>
  );
}
