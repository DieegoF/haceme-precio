import React from "react";
import { Clock } from "lucide-react";

// Tarjeta con forma de ticket: etiqueta «$» en fibrón, cuenta regresiva arriba y
// línea punteada con cortes a los costados antes de los botones.
export function Ticket({ timer, children, foot, as: Tag = "div", className = "" }) {
  return (
    <Tag className={`relative rounded-3xl border-[1.5px] border-ink bg-white ${className}`}>
      <span aria-hidden="true" className="absolute -top-3 right-4 flex h-11 w-11 rotate-6 items-center justify-center rounded-xl border-[1.5px] border-ink bg-hpred font-marker text-2xl text-white">$</span>
      <div className="flex flex-col items-center gap-3 px-4 pb-4 pt-5 text-center">
        {timer && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[13px] font-bold text-amber-700">
            <Clock size={14} /> {timer}
          </span>
        )}
        {children}
      </div>
      {foot && (
        <>
          <div aria-hidden="true" className="relative mx-5 border-t-2 border-dashed border-zinc-300">
            <span className="absolute -left-[33px] -top-[13px] h-6 w-6 rounded-full border-r-[1.5px] border-ink bg-paper" />
            <span className="absolute -right-[33px] -top-[13px] h-6 w-6 rounded-full border-l-[1.5px] border-ink bg-paper" />
          </div>
          <div className="p-4">{foot}</div>
        </>
      )}
    </Tag>
  );
}

// Precio viejo tachado arriba, precio nuevo grande abajo.
export function TicketPrice({ label, was, now, note }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      {was && <p className="text-[14px] text-zinc-500">{label} <span className="line-through decoration-rose-500 decoration-2">{was}</span></p>}
      <p className="font-display text-5xl font-extrabold leading-none tracking-tight">{now}</p>
      {note && <p className="mt-1 text-[14px] font-medium text-zinc-600">{note}</p>}
    </div>
  );
}
