import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Link2, BellRing, Lock, Zap, Repeat2, Share2, Store, ShieldCheck, Check, ChevronDown, MessageCircle, ShoppingBag, Clock3, X } from "lucide-react";
import { LOGO_HORIZ } from "../prototype/brand.js";
import { basicoVsGratis, monthlyCompare, COMPETITOR } from "../lib/plans.js";

// Landing pública (responsive). No depende del prototipo: carga liviana.
const PLANS = [
  { k: "gratis", t: "Gratis", who: "Para empezar a vender", p: "$0", per: "/mes", box: "3% solo en lo que cobrás con Mercado Pago en la app. Sin comisión hasta fin de año.",
    f: ["Publicaciones sin límite", "Ofertas con mínimo oculto", "Tu vidriera con un link", "Avisos al celu y por mail"], cta: "Empezar gratis" },
  { k: "mensual", t: "Básico", who: "Si vendés seguido", p: "$10.000", per: "/mes", box: "Sin comisión: todo lo que vendés es tuyo. 15 días de prueba.", star: true,
    pre: "Todo lo del Gratis, y además:", f: ["0% de comisión siempre", "Métricas de visitas y ofertas", "Sin costo por venta, vendas lo que vendas"], cta: "Probar 15 días gratis" },
  { k: "tienda", t: "Tienda", who: "Para locales y marcas", p: "$40.000", per: "/mes", box: "Tu tienda online sin armar un e-commerce. 15 días de prueba.",
    pre: "Todo lo del Básico, y además:", f: ["Talles, colores y stock", "Carrito y pedidos", "Promos con cuenta regresiva", "Logo, portada y colores propios"], cta: "Probar 15 días gratis" },
];
const FAQS = [
  ["¿Tengo que dejar Marketplace, Instagram o WhatsApp?", "No. Seguís publicando donde siempre y compartís tu link. Haceme Precio se encarga de las ofertas y de las preguntas repetidas."],
  ["¿El comprador tiene que descargar algo o crear una cuenta?", "No. Toca el link, ve fotos y precio, y oferta desde el navegador. Sin cuenta ni contraseña."],
  ["¿Alguien puede ver mi precio mínimo?", "No. Lo mínimo que aceptás queda guardado en el servidor y nunca le llega al comprador. Las ofertas más bajas se frenan solas."],
  ["¿Cómo cobro?", "Conectás tu Mercado Pago y el comprador paga con un botón: la plata va directo a tu cuenta y se confirma sola. También podés coordinar por WhatsApp como siempre. Nunca aceptes capturas como comprobante."],
  ["¿Cobran comisión por venta?", "Solo en el plan Gratis: 3% de las ventas que cobrás con Mercado Pago dentro de la app (y recién desde el 1 de enero de 2027). Lo que cobrás en efectivo no paga nada. Con el Básico o la Tienda no pagás comisión."],
  ["¿Puedo cancelar cuando quiera?", "Sí, con un botón desde «Mi cuenta». Seguís usando lo que pagaste hasta el final del período."],
];

export default function Landing() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white font-sans text-ink">
      <Nav />
      <Hero />
      <Problem />
      <How />
      <Features />
      <ForWho />
      <Compare />
      <Plans />
      <Safety />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  );
}

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const btnRed = "inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-hpred px-7 text-[16px] font-semibold text-white shadow-sm transition hover:bg-hpred-dark";
const btnGhost = "inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-white px-6 text-[15px] font-semibold text-ink ring-1 ring-zinc-300 transition hover:bg-zinc-50";

function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-kraft-200/60 bg-kraft-50/90 backdrop-blur">
      <div className={`${wrap} flex h-16 items-center justify-between`}>
        <Link to="/" aria-label="Haceme Precio"><img src={LOGO_HORIZ} alt="Haceme Precio" className="h-8 w-auto" /></Link>
        <nav className="hidden items-center gap-7 text-[14px] font-medium text-zinc-700 md:flex">
          <a href="#como-funciona" className="hover:text-ink">Cómo funciona</a>
          <a href="#planes" className="hover:text-ink">Planes</a>
          <a href="#preguntas" className="hover:text-ink">Preguntas</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/ingresar" className="rounded-xl px-3 py-2 text-[14px] font-semibold text-zinc-700 hover:bg-white">Ingresar</Link>
          <Link to="/ingresar?plan=gratis" className="hidden rounded-xl bg-hpred px-4 py-2 text-[14px] font-semibold text-white sm:inline-flex">Empezar gratis</Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="overflow-hidden bg-kraft-50">
      <div className={`${wrap} grid items-center gap-12 pb-16 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24 lg:pt-16`}>
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-zinc-700 ring-1 ring-kraft-200">🇦🇷 Para los que venden por WhatsApp, Instagram, Marketplace o en su local</p>
          <h1 className="mt-5 font-display text-[34px] font-black leading-[1.05] tracking-tight sm:text-[52px] lg:text-[62px]">
            Vendé sin contestar 40 veces{" "}
            <span className="relative inline-block sm:whitespace-nowrap">
              “¿sigue disponible?”
              <span aria-hidden className="absolute left-0 right-0 top-[55%] h-[6px] -rotate-2 rounded-full bg-hpred" />
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-zinc-700 sm:text-[19px]">
            Compartís un link y te llegan <b>ofertas en serio</b>, no charlas eternas. Las ofertas bajas se frenan solas, las buenas se aceptan con un botón y tu precio mínimo no lo ve nadie.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/ingresar?plan=gratis" className={btnRed}>Empezar gratis</Link>
            <Link to="/demo" className={btnGhost}>Ver cómo funciona</Link>
          </div>
          <p className="mt-3 text-[13px] text-zinc-500">Gratis para empezar · sin tarjeta · pagás solo cuando vendés</p>
        </div>
        <HeroPhone />
      </div>
    </section>
  );
}

// Secuencia del hero: oferta → contraoferta → trato cerrado, en loop (cada paso ~2,8 s).
// Con «reducir movimiento» queda quieta en el trato cerrado.
const STEPS = [
  { k: "oferta", tag: "¡Te hicieron precio!", was: "Tu precio $150.000", now: "$135.000", note: "Lucía te ofrece $15.000 menos", timer: "11:42:08" },
  { k: "contra", tag: "Contraoferta enviada", was: "Lucía ofreció $135.000", now: "$142.000", note: "Le propusiste $142.000", timer: "Esperando a Lucía" },
  { k: "trato", tag: "¡Trato cerrado!", was: "Tu precio $150.000", now: "$142.000", note: "Lucía aceptó · te escribe por WhatsApp" },
];
function HeroSequence() {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [i, setI] = useState(reduce ? 2 : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % STEPS.length), 2800);
    return () => clearInterval(t);
  }, [reduce]);
  const st = STEPS[i];
  const done = st.k === "trato";
  return (
    <div className="px-4 pb-5" aria-live="polite">
      <p className="text-[12px] text-zinc-500">Bici rodado 26 · <Lock size={10} className="inline" /> tu mínimo $125.000</p>
      <div key={st.k} className="hp-step relative mt-4 flex min-h-[250px] flex-col justify-center rounded-3xl border-[1.5px] border-ink bg-white px-4 pb-4 pt-5 text-center">
        <span aria-hidden="true" className="absolute -top-3 right-3 flex h-9 w-9 rotate-6 items-center justify-center rounded-xl border-[1.5px] border-ink bg-hpred font-marker text-xl text-white">$</span>
        {done ? (
          <span className="hp-pop-in mx-auto flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-ink bg-emerald-600 text-white"><Check size={30} strokeWidth={3} /></span>
        ) : (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.k === "contra" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-700"}`}><Clock3 size={12} /> {st.timer}</span>
        )}
        <p className="mt-2 font-display text-lg font-extrabold">{st.tag}</p>
        <p className="text-[12px] text-zinc-500 line-through">{st.was}</p>
        <p className={`font-display text-4xl font-extrabold ${done ? "text-emerald-700" : ""}`}>{st.now}</p>
        <p className="text-[12px] text-zinc-600">{st.note}</p>
        {st.k === "oferta" && <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] font-semibold"><span className="rounded-xl bg-hpred py-2 text-white">Aceptar</span><span className="rounded-xl py-2 ring-1 ring-zinc-300">Contraofertar</span></div>}
        {done && <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-[12px] font-semibold text-white"><MessageCircle size={13} /> Escribirle por WhatsApp</div>}
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
        {STEPS.map((x, n) => <span key={x.k} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-hpred" : "w-1.5 bg-zinc-300"}`} />)}
      </div>
    </div>
  );
}

// Celular dibujado con HTML: muestra cómo llegan las ofertas.
function HeroPhone() {
  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <div className="absolute -inset-6 -z-0 rounded-[48px] bg-hpred/10 blur-2xl" aria-hidden />
      <div className="relative rounded-[42px] bg-ink p-3 shadow-2xl">
        <div className="overflow-hidden rounded-[32px] bg-white">
          <div className="flex items-center justify-between bg-white px-5 pb-2 pt-3 text-[11px] font-semibold text-zinc-500"><span>09:41</span><span className="h-5 w-20 rounded-full bg-ink" /><span>5G</span></div>
          <HeroSequence />
        </div>
      </div>
      <div className="absolute -left-40 top-[30%] hidden rotate-[-6deg] lg:block rounded-2xl bg-white px-3 py-2 text-[12px] font-semibold shadow-lg ring-1 ring-zinc-200">🛡️ 9 ofertas bajas frenadas</div>
      <div className="absolute -right-28 bottom-[18%] hidden rotate-[5deg] lg:block rounded-2xl bg-white px-3 py-2 text-[12px] font-semibold shadow-lg ring-1 ring-zinc-200">⚡ Aceptada sola</div>
    </div>
  );
}

function Problem() {
  const before = ["«¿Sigue disponible?» 40 veces por día", "Te ofrecen la mitad y discuten", "Te clavan el visto después de reservar", "Tu mejor precio queda expuesto"];
  const after = ["Un link con fotos, precio y estado", "Lo bajo se frena solo, sin que contestes", "Cada oferta tiene tiempo para responder", "Tu mínimo no lo ve nadie"];
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className={wrap}>
        <h2 className="max-w-2xl font-display text-3xl font-black leading-tight sm:text-4xl">Vender por chat te come el día. Con un link, lo resolvés en minutos.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl bg-zinc-50 p-6 ring-1 ring-zinc-200 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Antes</p>
            <ul className="mt-4 space-y-3">{before.map((t) => <li key={t} className="flex gap-2.5 text-[16px] text-zinc-600"><X size={20} className="mt-0.5 shrink-0 text-zinc-400" /> {t}</li>)}</ul>
          </div>
          <div className="rounded-3xl bg-ink p-6 text-white sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-wider text-kraft">Con Haceme Precio</p>
            <ul className="mt-4 space-y-3">{after.map((t) => <li key={t} className="flex gap-2.5 text-[16px]"><Check size={20} className="mt-0.5 shrink-0 text-kraft" /> {t}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function How() {
  const steps = [
    [Camera, "Sacás una foto", "Le ponés precio y lo mínimo que aceptás. Listo en menos de un minuto."],
    [Link2, "Compartís tu link", "En tu estado de WhatsApp, en Instagram, en Marketplace o en un grupo. Se ve con foto y precio."],
    [BellRing, "Te llega lo que vale la pena", "Las ofertas bajas se frenan solas. Las buenas las aceptás con un botón y coordinás por WhatsApp."],
  ];
  return (
    <section id="como-funciona" className="scroll-mt-20 bg-kraft-50 py-16 lg:py-24">
      <div className={wrap}>
        <p className="text-sm font-semibold uppercase tracking-wider text-hpred">Cómo funciona</p>
        <h2 className="mt-2 font-display text-3xl font-black sm:text-4xl">Así de simple</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(([Icon, t, d], i) => (
            <li key={t} className="rounded-3xl bg-white p-6 ring-1 ring-kraft-200">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-hpred text-white"><Icon size={20} /></span>
                <span className="font-display text-4xl font-black text-kraft-200">{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-xl font-extrabold">{t}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Features() {
  const items = [
    [Lock, "Mínimo oculto", "Ponés lo mínimo que aceptás. Nadie lo ve, y las ofertas más bajas se frenan solas."],
    [Zap, "Venta automática", "Si ofrecen cerca de tu precio, se acepta sola y te avisamos. Vendés mientras dormís."],
    [Repeat2, "Sin regateo eterno", "Cada comprador tiene 3 intentos. Podés contraofertar una vez y listo."],
    [Clock3, "Todo con tiempo", "12 horas para responder y 12 para cerrar. Si la oferta te sirve, se acepta sola aunque estés durmiendo."],
    [Share2, "Link que se ve bien", "Al pegarlo en WhatsApp o Instagram aparece la foto, el título y el precio."],
    [Store, "Tu vidriera o tu tienda", "Todo lo que vendés en un link. Si tenés local: talles, colores, carrito y pedidos."],
  ];
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className={wrap}>
        <h2 className="max-w-2xl font-display text-3xl font-black sm:text-4xl">Lo que hace por vos</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(([Icon, t, d]) => (
            <div key={t} className="rounded-3xl p-6 ring-1 ring-zinc-200 transition hover:ring-zinc-300">
              <Icon size={24} className="text-hpred" />
              <h3 className="mt-3 font-display text-lg font-extrabold">{t}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-zinc-600">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ForWho() {
  const who = [
    ["📱", "Vendés en Marketplace", "Muebles, tecnología, lo que sea. Dejás de contestar lo mismo y filtrás a los que regatean de más."],
    ["💬", "Vendés por WhatsApp o Instagram", "Ropa, emprendimientos, reventa. Un link para tu estado o tu bio con todo lo que tenés."],
    ["🏬", "Tenés un local", "Tu ventana de venta online sin armar un e-commerce: precio fijo, talles, colores, carrito y retiro."],
  ];
  return (
    <section className="bg-ink py-16 text-white lg:py-24">
      <div className={wrap}>
        <h2 className="max-w-2xl font-display text-3xl font-black sm:text-4xl">Para cualquiera que venda productos</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {who.map(([e, t, d]) => (
            <div key={t} className="rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
              <p className="text-4xl">{e}</p>
              <h3 className="mt-3 font-display text-xl font-extrabold">{t}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-300">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Comparación de costos: datos del competidor en src/lib/plans.js (con fuente y fecha).
function Compare() {
  const r = monthlyCompare(10, 45000);
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className={`${wrap} text-center`}>
        <h2 className="font-display text-3xl font-black sm:text-5xl">Lo que vendés, queda para vos.</h2>
        <p className="mx-auto mt-3 max-w-xl text-[16px] text-zinc-600">Si vendés 10 camperas de {fmtArs(45000)} en un mes, esto pagás por la plataforma:</p>
        <div className="mx-auto mt-10 grid max-w-3xl items-center gap-6 sm:grid-cols-[1fr_auto_1fr]">
          <div>
            <p className="font-display text-5xl font-black tabular-nums text-zinc-400 sm:text-6xl">+{fmtArs(r.them)}</p>
            <p className="mt-2 text-[14px] font-semibold text-zinc-500">{COMPETITOR.name} · plan {COMPETITOR.plan}</p>
            <p className="text-[12px] text-zinc-400">{fmtArs(COMPETITOR.monthly)} por mes + {COMPETITOR.pct}% de cada venta</p>
          </div>
          <span aria-hidden="true" className="mx-auto h-px w-24 bg-zinc-300 sm:h-28 sm:w-px" />
          <div>
            <p className="font-display text-5xl font-black tabular-nums text-hpred sm:text-6xl">{fmtArs(r.gratis)}</p>
            <p className="mt-2 text-[14px] font-semibold">Haceme Precio · plan Gratis</p>
            <p className="text-[12px] text-zinc-500">{r.gratis === 0 ? "Sin costo fijo y sin comisión hasta fin de año" : `${fmtArs(r.gratis)} solo si cobraste todo con Mercado Pago`}</p>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-2xl text-[14px] text-zinc-600">
          Desde el 1/1/2027 el Gratis cobra 3% solo de lo que cobrás con Mercado Pago en la app ({fmtArs(r.gratis2027)} si fueran las 10). En efectivo o transferencia, {fmtArs(0)}. Y si vendés seguido, el Básico es {fmtArs(r.basico)} fijos sin comisión.
        </p>
        <p className="mx-auto mt-4 max-w-2xl text-[11px] text-zinc-400">
          Precio de {COMPETITOR.name} según su <a href={COMPETITOR.source} target="_blank" rel="noreferrer" className="underline">página oficial de planes</a>, pago mensual, ventas cobradas con medios que no son su Pago Nube. Consultado el {COMPETITOR.checked}. En ambos casos el costo de Mercado Pago va aparte.
        </p>
      </div>
    </section>
  );
}

const SALES = [150000, 330000, 500000, 1000000];
function Plans() {
  const [sales, setSales] = useState(SALES[2]);
  const cmp = basicoVsGratis(sales);
  return (
    <section id="planes" className="scroll-mt-20 bg-kraft-50 py-16 lg:py-24">
      <div className={wrap}>
        <p className="text-sm font-semibold uppercase tracking-wider text-hpred">Planes</p>
        <h2 className="mt-2 font-display text-3xl font-black leading-tight sm:text-5xl">Empezá gratis.<br /><span className="text-hpred">Pagá solo cuando vendés.</span></h2>
        <p className="mt-3 text-[16px] text-zinc-600">Sin tarjeta. Sin comisión hasta fin de año.</p>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.k} className={`relative flex flex-col rounded-3xl bg-white p-6 ${p.star ? "ring-2 ring-hpred shadow-[0_0_0_8px_#E8ECFA]" : "ring-1 ring-kraft-200"}`}>
              {p.star && <span className="absolute -top-4 right-6 rotate-[-3deg] rounded-xl border-[1.5px] border-ink bg-[#FFD731] px-3 py-0.5 font-marker text-[15px] text-ink">Si vendés seguido</span>}
              <h3 className="font-display text-xl font-extrabold">{p.t}</h3>
              <p className="text-[14px] text-zinc-500">{p.who}</p>
              <p className="mt-3"><span className="font-display text-4xl font-black">{p.p}</span> <span className="text-[13px] text-zinc-500">{p.per}</span></p>
              <p className="mt-3 rounded-2xl bg-zinc-100 px-3 py-2.5 text-[13px] leading-snug text-zinc-700">{p.box}</p>
              {p.k === "mensual" && (
                <div className="mt-3">
                  <label htmlFor="ventas-mp" className="text-[12px] font-semibold text-zinc-600">¿Cuánto vendés por mes con Mercado Pago?</label>
                  <select id="ventas-mp" value={sales} onChange={(e) => setSales(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-[14px] font-semibold">
                    {SALES.map((v) => <option key={v} value={v}>{fmtArs(v)}</option>)}
                  </select>
                  <p className={`mt-1.5 text-[12px] font-semibold ${cmp.best === "basico" ? "text-emerald-700" : "text-zinc-600"}`}>
                    {cmp.best === "basico" ? `Con el Básico ahorrás ${fmtArs(cmp.diff)} por mes (el 3% serían ${fmtArs(cmp.fee)}).` : `Te conviene el Gratis: el 3% serían ${fmtArs(cmp.fee)}, menos que el abono.`}
                  </p>
                </div>
              )}
              <Link to={`/ingresar?plan=${p.k}`} className={`mt-5 flex min-h-[48px] items-center justify-center rounded-2xl text-[15px] font-semibold ${p.star ? "bg-hpred text-white" : "bg-ink text-white"}`}>{p.cta}</Link>
              <hr className="my-5 border-zinc-200" />
              {p.pre && <p className="mb-2 text-[13px] font-semibold">{p.pre}</p>}
              <ul className="flex-1 space-y-2">{p.f.map((f) => <li key={f} className="flex gap-2 text-[14px]"><Check size={16} className="mt-0.5 shrink-0 text-hpred" /> {f}</li>)}</ul>
            </div>
          ))}
        </div>
        <Link to="/ingresar?plan=pro" className="mx-auto mt-8 flex w-fit flex-wrap items-center justify-center gap-x-2 rounded-full bg-white px-5 py-2.5 text-[14px] ring-1 ring-kraft-200">
          <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">Próximamente</span> <b>Pro con IA</b> · $30.000/mes · <span className="font-semibold text-hpred underline">Anotarme</span>
        </Link>
        <p className="mt-6 text-center text-[12px] text-zinc-500">El plan Gratis no cobra comisión hasta el 31/12/2026. Lo que cobrás en efectivo o por transferencia nunca paga. <a href="#preguntas" className="underline">Preguntas frecuentes</a></p>
      </div>
    </section>
  );
}
const fmtArs = (n) => "$" + n.toLocaleString("es-AR");

function Safety() {
  const items = ["Tu mínimo y tus reglas se guardan en el servidor: el comprador nunca los ve.", "Un producto no se puede vender dos veces: un solo trato a la vez.", "El WhatsApp del comprador lo ves recién cuando hay trato.", "Nunca te pedimos capturas como comprobante de pago."];
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2`}>
        <div>
          <ShieldCheck size={36} className="text-hpred" />
          <h2 className="mt-3 font-display text-3xl font-black sm:text-4xl">Vendé tranquilo</h2>
          <p className="mt-3 text-[16px] text-zinc-600">Pensado para que no te quieran correr con el precio ni con el pago.</p>
        </div>
        <ul className="space-y-3">{items.map((t) => <li key={t} className="flex gap-3 rounded-2xl bg-zinc-50 p-4 text-[15px] ring-1 ring-zinc-200"><Check size={18} className="mt-0.5 shrink-0 text-emerald-600" /> {t}</li>)}</ul>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="preguntas" className="scroll-mt-20 bg-kraft-50 py-16 lg:py-24">
      <div className="mx-auto w-full max-w-3xl px-5 sm:px-8">
        <h2 className="font-display text-3xl font-black sm:text-4xl">Preguntas frecuentes</h2>
        <div className="mt-8 divide-y divide-kraft-200 rounded-3xl bg-white ring-1 ring-kraft-200">
          {FAQS.map(([q, a], i) => (
            <div key={q}>
              <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[16px] font-semibold">
                {q}<ChevronDown size={18} className={`shrink-0 text-zinc-400 transition ${open === i ? "rotate-180" : ""}`} />
              </button>
              {open === i && <p className="-mt-2 px-6 pb-5 text-[15px] leading-relaxed text-zinc-600">{a}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="overflow-hidden bg-[#141E52] text-white">
      <div className={`${wrap} flex flex-col-reverse items-center gap-10 pt-14 md:flex-row md:gap-14 lg:pt-20`}>
        <CtaPhone />
        <div className="pb-4 md:pb-20">
          <h2 className="font-display text-4xl font-black leading-tight sm:text-5xl">Vendé desde el celu.<br /><span className="text-[#A3B3EC]">Negociá sin vueltas.</span></h2>
          <p className="mt-4 max-w-md text-[16px] text-white/80">Cargás el producto, compartís tu link y te llegan las ofertas. Aceptás, contraofertás o dejás que se frenen solas las bajas.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/ingresar?plan=gratis" className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-white px-7 text-[16px] font-semibold text-[#141E52]"><ShoppingBag size={18} /> Empezar gratis</Link>
            <Link to="/demo" className="inline-flex min-h-[54px] items-center justify-center rounded-2xl px-6 text-[16px] font-semibold text-white ring-1 ring-white/40">Ver la demo</Link>
          </div>
          <p className="mt-5 flex items-center gap-2 text-[13px] text-white/70"><Zap size={15} /> Funciona en el navegador del celu y la compu. No hay que descargar nada.</p>
        </div>
      </div>
    </section>
  );
}

// Celular dibujado con la pantalla real de una oferta, cortado abajo.
function CtaPhone() {
  return (
    <div aria-hidden="true" className="w-[270px] shrink-0 rounded-t-[40px] border-[6px] border-b-0 border-ink bg-ink p-2 pb-0 md:w-[300px]">
      <div className="h-[380px] overflow-hidden rounded-t-[32px] bg-paper px-4 pt-8 text-ink">
        <p className="text-center font-display text-xl font-extrabold">¡Te hicieron precio!</p>
        <div className="relative mt-4 rounded-3xl border-[1.5px] border-ink bg-white px-4 pb-4 pt-5 text-center">
          <span className="absolute -top-3 right-3 flex h-9 w-9 rotate-6 items-center justify-center rounded-xl border-[1.5px] border-ink bg-hpred font-marker text-xl text-white">$</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-700"><Clock3 size={12} /> 11:42:08</span>
          <p className="mt-2 text-[12px] text-zinc-500">Tu precio <span className="line-through">$45.000</span></p>
          <p className="font-display text-4xl font-extrabold">$38.000</p>
          <p className="text-[12px] text-zinc-600">te ofrece $7.000 menos</p>
          <div className="mt-3 rounded-2xl bg-hpred py-2.5 text-[14px] font-semibold text-white">Aceptar $38.000</div>
          <div className="mt-2 rounded-2xl py-2 text-[13px] font-semibold ring-1 ring-zinc-300">Contraofertar</div>
        </div>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="bg-ink py-10 text-zinc-400">
      <div className={`${wrap} flex flex-col gap-4 text-[13px] md:flex-row md:items-center md:justify-between`}>
        <img src={LOGO_HORIZ} alt="Haceme Precio" className="h-7 w-auto rounded bg-white p-1" />
        <p className="max-w-xl leading-relaxed">Haceme Precio es una herramienta para gestionar ofertas y condiciones comerciales entre partes. No actúa como intermediario financiero ni garantiza entregas.</p>
        <div className="flex flex-col gap-2">
          <Link to="/arrepentimiento" className="inline-flex w-fit items-center rounded-lg bg-white px-3 py-1.5 font-semibold text-ink">Botón de arrepentimiento</Link>
          <p className="flex flex-wrap gap-x-4 gap-y-1"><Link to="/baja" className="underline">Botón de baja</Link><Link to="/terminos" className="underline">Términos</Link><Link to="/privacidad" className="underline">Privacidad</Link><Link to="/ayuda" className="underline">Ayuda</Link><Link to="/demo" className="underline">Demo</Link><span>© {new Date().getFullYear()} Haceme Precio</span></p>
        </div>
      </div>
    </footer>
  );
}
