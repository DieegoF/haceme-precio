// «Llevá más, pagá menos»: descuento por cantidad. El servidor (place_order) hace la misma cuenta:
// se toma el mayor descuento entre la promo y el pack (no se suman); la liquidación no tiene pack.
export function tierPct(tiers, qty) {
  if (!Array.isArray(tiers)) return 0;
  return tiers.reduce((best, t) => (qty >= t.q && t.pct > best ? t.pct : best), 0);
}
// list: precio de lista · base: precio que ya paga (con promo si aplica) · qty: unidades del producto en el pedido.
export function packUnit(list, base, tiers, qty) {
  const pct = tierPct(tiers, qty);
  if (!pct) return base;
  return Math.min(base, Math.round((list * (100 - pct)) / 100));
}
