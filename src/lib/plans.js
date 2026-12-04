// Cuentas de los planes para la landing. Lo que se cobra de verdad lo decide el servidor (app_settings);
// esto solo sirve para mostrar ejemplos. Si cambian el % o la fecha, actualizar también acá.
export const COMMISSION_PCT = 3;
export const COMMISSION_FROM = "2027-01-01T00:00:00-03:00";
export const BASICO_MES = 10000;

// Comisión del plan Gratis sobre lo cobrado con Mercado Pago en un mes (0 antes de la fecha de inicio).
export function gratisCommission(mpMonthly, now = Date.now()) {
  if (new Date(now) < new Date(COMMISSION_FROM)) return 0;
  return Math.round((Math.max(0, mpMonthly) * COMMISSION_PCT) / 100);
}

// ¿Conviene el Básico? Compara el 3% (ya vigente) contra el abono fijo.
export function basicoVsGratis(mpMonthly) {
  const fee = Math.round((Math.max(0, mpMonthly) * COMMISSION_PCT) / 100);
  return { fee, best: fee > BASICO_MES ? "basico" : "gratis", diff: Math.abs(fee - BASICO_MES) };
}

// Comparación de la landing. Competidor: Tiendanube, plan Esencial (Argentina).
// Fuente oficial: https://www.tiendanube.com/planes-y-precios?c=AR (consultado el 04/12/2026).
// Ajustan precios cada trimestre (enero, abril, julio y octubre): revisar y actualizar acá.
export const COMPETITOR = {
  name: "Tiendanube", plan: "Esencial", monthly: 29999, pct: 2,
  source: "https://www.tiendanube.com/planes-y-precios?c=AR", checked: "04/12/2026",
};

// Lo que paga por mes por la plataforma quien vende `sales` veces a `ticket` (sin contar el costo de Mercado Pago, que es igual en las dos).
export function monthlyCompare(sales, ticket, now = Date.now()) {
  const volume = sales * ticket;
  const them = COMPETITOR.monthly + Math.round((volume * COMPETITOR.pct) / 100);
  const gratis = gratisCommission(volume, now);
  const gratis2027 = Math.round((volume * COMMISSION_PCT) / 100);
  return { volume, them, gratis, gratis2027, basico: BASICO_MES };
}
