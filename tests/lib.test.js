// Tests de la lógica que no depende de Supabase: precios, promos, links y formato de plata.
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";

vi.mock("../src/lib/supabase.js", () => ({ supabase: null, supabaseConfigured: false }));

const { fmt, parseMoney, moneyInput } = await import("../src/lib/format.js");
const { slugify, validSlug } = await import("../src/lib/slug.js");
const { RESERVED_SLUGS } = await import("../src/lib/reserved.js");
const { activePromo, promoApplies, priceFor, offPct, countdown, normText } = await import("../src/lib/promo.js");

describe("plata", () => {
  it("formatea en pesos argentinos", () => {
    expect(fmt(15000)).toBe("$15.000");
    expect(fmt("abc")).toBe("$0");
  });
  it("lee lo que escribe el vendedor", () => {
    expect(parseMoney("$ 12.500")).toBe(12500);
    expect(parseMoney("")).toBe(0);
    expect(moneyInput("12500")).toBe("12.500");
  });
});

describe("links de vendedores", () => {
  it("arma el link sin tildes ni espacios", () => {
    expect(slugify("Luna Ropa")).toBe("luna-ropa");
    expect(slugify("  Ñandú & Café ")).toBe("nandu-cafe");
  });
  it("no deja usar links reservados de la app", () => {
    expect(validSlug("luna-ropa")).toBe(true);
    expect(validSlug("panel")).toBe(false);
    expect(validSlug("-mal")).toBe(false);
  });
  it("la lista de reservados del servidor es la misma que la del frontend", () => {
    const server = fs.readFileSync(new URL("../server.js", import.meta.url), "utf8");
    const list = server.match(/const RESERVED = new Set\(\[([^\]]+)\]\)/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
    expect([...list].sort()).toEqual([...RESERVED_SLUGS].sort());
  });
});

describe("promos de la tienda", () => {
  const now = new Date("2026-12-01T12:00:00Z").getTime();
  const store = { promo: { text: "Hot Sale", pct: "20", scope: "Todo", ends_at: "2026-12-05T00:00:00Z" } };

  it("una promo vencida no aplica", () => {
    expect(activePromo({ promo: { ...store.promo, ends_at: "2026-11-30T00:00:00Z" } }, now)).toBeNull();
  });
  it("aplica el descuento y muestra el precio de antes", () => {
    expect(priceFor({ list_price: 10000 }, store, now)).toEqual({ price: 8000, was: 10000, promo: true });
  });
  it("la liquidación no suma la promo", () => {
    expect(promoApplies({ list_price: 10000, liquidation: true }, activePromo(store, now))).toBe(false);
  });
  it("la promo por colección ignora mayúsculas y tildes", () => {
    const p = activePromo({ promo: { ...store.promo, scope: "Remeras " } }, now);
    expect(promoApplies({ collection: "remeras" }, p)).toBe(true);
    expect(promoApplies({ collection: "Buzos" }, p)).toBe(false);
    expect(normText(" Camisón ")).toBe("camison");
  });
  it("sin promo usa el precio tachado del vendedor solo si es mayor", () => {
    expect(priceFor({ list_price: 8000, compare_at: 10000 }, {}, now)).toEqual({ price: 8000, was: 10000, promo: false });
    expect(priceFor({ list_price: 8000, compare_at: 5000 }, {}, now).was).toBeNull();
    expect(offPct(8000, 10000)).toBe(20);
  });
  it("cuenta regresiva", () => {
    expect(countdown("2026-12-01T13:30:05Z", now)).toBe("01:30:05");
    expect(countdown("2026-12-03T15:00:00Z", now)).toBe("2 d 3 h");
    expect(countdown("2026-11-01T00:00:00Z", now)).toBe("00:00:00");
  });
});

import { gratisCommission, basicoVsGratis } from "../src/lib/plans.js";
import { countdownParts } from "../src/lib/promo.js";

describe("plans", () => {
  it("sin comisión antes del 1/1/2027 y 3% después", () => {
    expect(gratisCommission(100000, new Date("2026-12-31T12:00:00-03:00"))).toBe(0);
    expect(gratisCommission(100000, new Date("2027-01-01T00:00:00-03:00"))).toBe(3000);
  });
  it("el Básico conviene recién arriba de $333.333 con MP", () => {
    expect(basicoVsGratis(150000)).toEqual({ fee: 4500, best: "gratis", diff: 5500 });
    expect(basicoVsGratis(330000).best).toBe("gratis");
    expect(basicoVsGratis(500000)).toEqual({ fee: 15000, best: "basico", diff: 5000 });
  });
});

describe("countdownParts", () => {
  it("separa días, horas, minutos y segundos y no baja de cero", () => {
    const now = new Date("2026-12-04T00:00:00Z");
    expect(countdownParts("2026-12-05T02:03:04Z", now)).toEqual({ d: 1, h: 2, m: 3, s: 4 });
    expect(countdownParts("2026-12-03T00:00:00Z", now)).toEqual({ d: 0, h: 0, m: 0, s: 0 });
  });
});
