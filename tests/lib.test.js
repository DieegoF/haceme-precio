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

import { tierPct, packUnit } from "../src/lib/packs.js";
describe("packs (llevá más, pagá menos)", () => {
  const tiers = [{ q: 2, pct: 10 }, { q: 3, pct: 15 }];
  it("toma el mayor pack alcanzado", () => {
    expect(tierPct(tiers, 1)).toBe(0);
    expect(tierPct(tiers, 2)).toBe(10);
    expect(tierPct(tiers, 5)).toBe(15);
    expect(tierPct(null, 5)).toBe(0);
  });
  it("no suma con la promo: se queda con el mayor descuento", () => {
    expect(packUnit(10000, 10000, tiers, 2)).toBe(9000);
    expect(packUnit(10000, 8000, tiers, 3)).toBe(8000); // promo 20% gana al pack 15%
    expect(packUnit(10000, 9500, tiers, 3)).toBe(8500); // pack 15% gana a promo 5%
  });
});

import { methodShare } from "../src/lib/sales.js";
import { isOn, toggle } from "../src/lib/features.js";
describe("ventas por medio de pago", () => {
  it("reparte % sobre lo que tiene dato y suma todo en el total", () => {
    expect(methodShare({ mercadopago: 60000, efectivo: 30000, transferencia: 10000, sin_dato: 5000 }))
      .toEqual({ total: 105000, pct: { mercadopago: 60, efectivo: 30, transferencia: 10 } });
    expect(methodShare({}).pct.mercadopago).toBe(0);
  });
});
describe("funciones", () => {
  it("todo prendido por defecto; lo de Tienda solo en Tienda; dependencias", () => {
    expect(isOn({ features: {} }, "offers")).toBe(true);
    expect(isOn({ is_store: false }, "promo")).toBe(false);
    expect(isOn({ is_store: true }, "promo")).toBe(true);
    expect(isOn({ features: { offers: false } }, "w_ofertas")).toBe(false);
  });
  it("apagar guarda false y prender saca la clave", () => {
    expect(toggle({}, "offers", false)).toEqual({ offers: false });
    expect(toggle({ offers: false }, "offers", true)).toEqual({});
  });
});

import { monthlyCompare } from "../src/lib/plans.js";
describe("comparación de costos", () => {
  it("10 ventas de $45.000: Tiendanube Esencial vs Haceme Precio", () => {
    const r = monthlyCompare(10, 45000, new Date("2026-12-10T12:00:00-03:00"));
    expect(r).toEqual({ volume: 450000, them: 38999, gratis: 0, gratis2027: 13500, basico: 10000 });
    expect(monthlyCompare(10, 45000, new Date("2027-02-01T12:00:00-03:00")).gratis).toBe(13500);
  });
});

const { parseReelUrl, playerSrc, previewSrc, thumbSrc, validReelId, move } = await import("../src/lib/reels.js");

describe("videos de la tienda (TikTok e Instagram)", () => {
  it("reconoce links de TikTok", () => {
    expect(parseReelUrl("https://www.tiktok.com/@luna.ropa/video/7301234567890123456?is_from_webapp=1")).toEqual({
      platform: "tiktok", id: "7301234567890123456", kind: "video", url: "https://www.tiktok.com/@luna.ropa/video/7301234567890123456",
    });
    expect(parseReelUrl("tiktok.com/@luna/video/7301234567890123456").id).toBe("7301234567890123456");
    expect(parseReelUrl("https://vm.tiktok.com/ZMabc123/")).toEqual({ platform: "tiktok", short: true, url: "https://vm.tiktok.com/ZMabc123/" });
    expect(parseReelUrl("https://www.tiktok.com/t/ZT8abc/").short).toBe(true);
  });
  it("reconoce reels y posts de Instagram", () => {
    expect(parseReelUrl("https://www.instagram.com/reel/C3xYz_12AbC/?igsh=abc")).toEqual({
      platform: "instagram", id: "C3xYz_12AbC", kind: "reel", url: "https://www.instagram.com/reel/C3xYz_12AbC/",
    });
    expect(parseReelUrl("https://instagram.com/reels/C3xYz_12AbC").kind).toBe("reel");
    expect(parseReelUrl("https://www.instagram.com/lunaropa/reel/C3xYz_12AbC/").id).toBe("C3xYz_12AbC");
    expect(parseReelUrl("https://www.instagram.com/p/C3xYz_12AbC/").kind).toBe("p");
  });
  it("saca el link del texto de «Compartir»", () => {
    expect(parseReelUrl("Mirá este video 👀 https://www.instagram.com/reel/C3xYz_12AbC/ chau").id).toBe("C3xYz_12AbC");
  });
  it("rechaza lo que no es un video", () => {
    expect(parseReelUrl("")).toBe(null);
    expect(parseReelUrl("https://www.instagram.com/lunaropa/")).toBe(null);
    expect(parseReelUrl("https://youtube.com/shorts/abc")).toBe(null);
    expect(parseReelUrl("https://tiktok.com.evil.com/@a/video/7301234567890123456")).toBe(null);
    expect(parseReelUrl("javascript:alert(1)")).toBe(null);
  });
  it("arma el reproductor oficial solo con ids válidos", () => {
    expect(playerSrc({ platform: "tiktok", video_id: "7301234567890123456" })).toMatch(/^https:\/\/www\.tiktok\.com\/player\/v1\/7301234567890123456\?/);
    expect(playerSrc({ platform: "instagram", video_id: "C3xYz_12AbC", kind: "reel" })).toBe("https://www.instagram.com/reel/C3xYz_12AbC/embed/");
    expect(playerSrc({ platform: "instagram", video_id: "../../x" })).toBe(null);
    expect(validReelId("tiktok", "abc")).toBe(false);
    expect(thumbSrc({ platform: "instagram", video_id: "C3xYz_12AbC", kind: "reel" })).toBe("/api/reels/thumb?p=instagram&id=C3xYz_12AbC");
  });
  it("arma la portada quieta (sin autoplay) para cuando no hay imagen", () => {
    expect(previewSrc({ platform: "tiktok", video_id: "7301234567890123456" })).toContain("autoplay=0");
    expect(previewSrc({ platform: "instagram", video_id: "C3xYz_12AbC", kind: "reel" })).toBe("https://www.instagram.com/reel/C3xYz_12AbC/embed/");
    expect(previewSrc({ platform: "tiktok", video_id: "x" })).toBe(null);
  });
  it("ordena la lista", () => {
    expect(move(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});
