// Reparto de lo vendido en el mes por medio de pago (para la tarjeta «Tus ventas»).
// Los % se calculan sobre lo que tiene dato; lo «sin dato» se muestra aparte.
export function methodShare(row = {}) {
  const keys = ["mercadopago", "efectivo", "transferencia"];
  const known = keys.reduce((t, k) => t + (row[k] || 0), 0);
  const pct = Object.fromEntries(keys.map((k) => [k, known ? Math.round(((row[k] || 0) / known) * 100) : 0]));
  return { total: known + (row.sin_dato || 0), pct };
}
