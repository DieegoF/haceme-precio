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
