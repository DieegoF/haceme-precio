import React, { useEffect } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { useAuth } from "../../lib/auth.jsx";
import { BrandBar } from "../../components/Brand.jsx";
import StoreEditor from "./StoreEditor.jsx";
import ReelsEditor from "./ReelsEditor.jsx";
import TransferEditor from "../../components/TransferEditor.jsx";
import MpConnect from "../../components/MpConnect.jsx";
import PlanCard from "../../components/PlanCard.jsx";
import PushToggle from "../../components/PushToggle.jsx";
import { signOutAndForgetDevice } from "../../lib/push.js";


export default function Cuenta() {
  const { seller, account, store, reload } = useOutletContext();
  const { session } = useAuth();
  const nav = useNavigate();
  const { hash } = useLocation();
  // Si llega desde «Ver plan Tienda» (#plan), baja directo a los planes.
  useEffect(() => { if (hash === "#plan") setTimeout(() => document.getElementById("plan")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }, [hash]);
  const salir = async () => { await signOutAndForgetDevice(); nav("/", { replace: true }); };
  return (
    <>
      <BrandBar />
      <main className="px-5 pt-6">
        <p className="text-sm text-zinc-500">Mi cuenta</p>
        <h1 className="font-display text-2xl font-extrabold">{seller.name}</h1>
        <a href={`/${seller.slug}`} target="_blank" rel="noreferrer" className="mt-1 block font-mono text-[13px] text-hpred underline">{window.location.host}/{seller.slug}</a>
        <p className="text-[12px] text-zinc-500">Tu vidriera: todo lo que publicás, en un solo link.</p>

        {seller.is_demo ? (
          <section className="mt-5 rounded-2xl bg-amber-50 p-4 text-[13px] text-amber-950 ring-1 ring-amber-200">
            <p className="font-bold">Cuenta de prueba</p>
            <p className="mt-1">Acá vas a ver tu plan, hasta cuándo lo tenés y el botón para pagarlo con Mercado Pago. También vas a conectar tu Mercado Pago para cobrar directo.</p>
          </section>
        ) : <div id="plan" className="scroll-mt-4"><PlanCard account={account} onPaid={reload} /></div>}

        <button onClick={() => nav("/panel/funciones")} className="mt-4 flex min-h-[52px] w-full items-center justify-between rounded-2xl bg-white px-4 py-2 text-left ring-1 ring-zinc-300">
          <span><b className="block text-[15px]">Funciones</b><span className="text-[12px] text-zinc-500">Prendé o apagá ofertas, promos y lo que ves en tu panel</span></span><span aria-hidden="true">›</span>
        </button>
        {account?.is_admin && <button onClick={() => nav("/admin")} className="mt-4 w-full rounded-2xl bg-zinc-900 py-3 text-[14px] font-semibold text-white">Panel de administración</button>}
        {!seller.is_demo && <PushToggle />}
        {!seller.is_demo && <MpConnect plan={account?.plan} />}
        {seller.is_store && store && <StoreEditor seller={seller} store={store} onSaved={reload} />}
        {seller.is_store && store && <ReelsEditor seller={seller} store={store} />}
        {seller.is_store && store && !seller.is_demo && <TransferEditor seller={seller} onSaved={reload} />}

        <a href="/ayuda" className="mt-4 flex min-h-[48px] items-center justify-center rounded-2xl bg-white text-[15px] font-semibold ring-1 ring-zinc-300">¿Necesitás ayuda? Preguntas y WhatsApp</a>
        <button onClick={() => nav("/demo")} className="mt-4 text-[13px] font-semibold text-hpred underline">Ver la demo completa</button>
        <div className="mt-8 border-t border-zinc-100 pt-4 text-center">
          <p className="text-[12px] text-zinc-500">Entraste como {session.user.email}</p>
          <button onClick={salir} className="mt-2 text-[13px] font-semibold text-zinc-600 underline">Cerrar sesión</button>
          <p className="mt-4 text-[12px] text-zinc-400"><a href="/terminos" className="underline">Términos</a> · <a href="/privacidad" className="underline">Privacidad</a> · <a href="/arrepentimiento" className="underline">Arrepentimiento</a> · <a href="/baja" className="underline">Darme de baja</a></p>
        </div>
      </main>
    </>
  );
}
