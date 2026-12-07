// Panel de funciones: qué tiene prendido cada vendedor. Se guarda en sellers.features (jsonb).
// Solo se guardan las claves apagadas (false); lo que no está, está prendido.
// El servidor también lo respeta: «offers» en submit_offer, «promo» y «qty_discount» en place_order.

export const FEATURES = [
  { group: "Vender", items: [
    { key: "offers", t: "Recibir ofertas", d: "Si lo apagás, no entran ofertas nuevas. Las abiertas las podés responder hasta que venzan." },
    { key: "promo", t: "Promo con cuenta regresiva", d: "La promo de tu tienda, con la fecha de fin que pongas.", plan: "Tienda" },
    { key: "qty_discount", t: "Llevá más, pagá menos", d: "Descuento por cantidad en los productos que configures.", plan: "Tienda" },
    { key: "reels", t: "Videos de tu tienda", d: "Tus reels de Instagram y TikTok, abajo de los productos.", plan: "Tienda" },
    { key: "how_to_pay", t: "Mostrar cómo se puede pagar", d: "Caja en cada producto con los medios que tenés prendidos.", plan: "Tienda" },
  ] },
  { group: "Mi panel", items: [
    { key: "w_ofertas", t: "Ofertas pendientes", needs: "offers", area: "vendedor" },
    { key: "w_publicaciones", t: "Mis publicaciones", area: "vendedor" },
    { key: "w_visitas", t: "Visitas", area: "vendedor" },
    { key: "w_compartir", t: "Compartir mi link", area: "vendedor" },
    { key: "w_negociacion", t: "Negociación", needs: "offers", area: "tienda" },
    { key: "w_pedidos-estado", t: "Pedidos por estado", area: "tienda" },
    { key: "w_mas-vistos", t: "Lo más visto", area: "tienda" },
    { key: "w_origen", t: "De dónde llegan", area: "tienda" },
  ] },
];

const ALL = FEATURES.flatMap((g) => g.items);

// ¿Está prendida? Respeta el plan (lo que el plan no trae está apagado) y las dependencias.
export function isOn(seller, key) {
  const f = ALL.find((x) => x.key === key);
  if (f?.plan === "Tienda" && !seller?.is_store) return false;
  if (seller?.features?.[key] === false) return false;
  if (f?.needs) return isOn(seller, f.needs);
  return true;
}

// Prender = sacar la clave; apagar = guardarla en false.
export function toggle(features, key, on) {
  const next = { ...(features || {}) };
  if (on) delete next[key]; else next[key] = false;
  return next;
}
