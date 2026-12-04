import React, { useEffect, useRef } from "react";

// Animación Lottie (archivos en public/anims). La librería se carga recién cuando hace falta,
// así no suma peso al resto de la app. Con «reducir movimiento» muestra el último cuadro quieto.
// playKey: cuando cambia, la animación arranca de nuevo.
export default function Lottie({ src, playKey = 0, speed = 1, segment, loop = false, autoplay = true, onDone, className = "", style }) {
  const box = useRef(null);
  const anim = useRef(null);
  const done = useRef(onDone);
  const opts = useRef({ speed, segment, loop, autoplay });
  useEffect(() => { done.current = onDone; opts.current = { speed, segment, loop, autoplay }; });

  useEffect(() => {
    let alive = true;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    Promise.all([import("lottie-web/build/player/lottie_light"), fetch(src).then((r) => r.json())])
      .then(([mod, data]) => {
        if (!alive || !box.current) return;
        const { speed, segment, loop, autoplay } = opts.current;
        const lottie = mod.default || mod;
        const a = lottie.loadAnimation({ container: box.current, renderer: "svg", loop, autoplay: false, animationData: data });
        anim.current = a;
        a.setSpeed(speed);
        a.addEventListener("complete", () => done.current?.());
        const last = (segment ? segment[1] : data.op) - 1;
        if (reduce || !autoplay) { a.goToAndStop(last, true); if (reduce) done.current?.(); }
        else if (segment) a.playSegments(segment, true);
        else a.play();
      })
      .catch(() => done.current?.());
    return () => { alive = false; anim.current?.destroy(); anim.current = null; };
  }, [src]);

  useEffect(() => {
    const a = anim.current;
    if (!a || !playKey) return;
    const { segment } = opts.current;
    if (segment) a.playSegments(segment, true); else a.goToAndPlay(0, true);
  }, [playKey]);

  return <div ref={box} aria-hidden="true" className={className} style={style} />;
}

// Recordar qué animaciones ya se vieron (una vez por oferta, por trato, etc.).
export function seenOnce(key) {
  try {
    const all = JSON.parse(localStorage.getItem("hp_seen") || "[]");
    if (all.includes(key)) return true;
    localStorage.setItem("hp_seen", JSON.stringify([...all, key].slice(-200)));
    return false;
  } catch { return true; }
}
