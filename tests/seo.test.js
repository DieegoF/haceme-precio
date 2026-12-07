import { describe, it, expect } from "vitest";
import { indexNowPayload, INDEXNOW_KEY, robotsTxt, sitemapXml, llmsTxt, homeJsonLd, productJsonLd, jsonLdScript, isNoindexPath, isAppPath, STATIC_PAGES } from "../src/lib/seo.js";
import { FAQS } from "../src/lib/faqs.js";

const O = "https://hacemeprecio.diegodev.com.ar";

describe("robots.txt", () => {
  it("en el sitio oficial deja pasar a todos, bloquea lo privado y apunta al sitemap", () => {
    const r = robotsTxt(O, true);
    expect(r).toContain("User-agent: *\nAllow: /");
    expect(r).toContain("Disallow: /panel");
    expect(r).toContain("Disallow: /admin");
    expect(r).toContain(`Sitemap: ${O}/sitemap.xml`);
  });
  it("en vistas previas bloquea todo", () => {
    expect(robotsTxt(O, false)).toContain("Disallow: /\n");
  });
});

describe("rutas", () => {
  it("lo privado y las tiendas demo no se indexan", () => {
    expect(isNoindexPath("/panel/productos")).toBe(true);
    expect(isNoindexPath("/tienda-demo/remera")).toBe(true);
    expect(isNoindexPath("/")).toBe(false);
    expect(isNoindexPath("/ayuda")).toBe(false);
    expect(isNoindexPath("/diegostore")).toBe(false);
  });
  it("distingue rutas de la app de tiendas", () => {
    expect(isAppPath("/")).toBe(true);
    expect(isAppPath("/pedido/123")).toBe(true);
    expect(isAppPath("/diegostore")).toBe(false);
  });
});

describe("sitemap", () => {
  it("escapa caracteres raros", () => {
    const x = sitemapXml([{ loc: `${O}/a&b`, priority: "0.5" }]);
    expect(x).toContain("<loc>https://hacemeprecio.diegodev.com.ar/a&amp;b</loc>");
    expect(x.startsWith('<?xml version="1.0"')).toBe(true);
  });
  it("las páginas fijas tienen título y descripción", () => {
    for (const p of Object.values(STATIC_PAGES)) {
      expect(p.title.length).toBeGreaterThan(10);
      expect(p.description.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("datos estructurados", () => {
  it("la home tiene organización, app con planes y preguntas", () => {
    const g = homeJsonLd(O, FAQS)["@graph"];
    const types = g.map((n) => n["@type"]);
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "SoftwareApplication", "FAQPage"]));
    const app = g.find((n) => n["@type"] === "SoftwareApplication");
    expect(app.offers.map((o) => o.price)).toEqual(["0", "10000", "40000"]);
    expect(g.find((n) => n["@type"] === "FAQPage").mainEntity).toHaveLength(FAQS.length);
  });
  it("un producto vendido figura agotado y con precio en pesos", () => {
    const j = productJsonLd(`${O}/x/y`, { title: "Remera", list_price: 12000.4, status: "vendida", photos: ["https://f/1.jpg"], sellers: { name: "Nico" } });
    expect(j.offers.availability).toBe("https://schema.org/SoldOut");
    expect(j.offers.price).toBe("12000");
    expect(j.offers.priceCurrency).toBe("ARS");
  });
  it("el <script> no se puede cerrar desde un texto", () => {
    expect(jsonLdScript({ name: "</script><b>" })).not.toContain("</script><b>");
  });
});

describe("llms.txt", () => {
  it("cuenta qué es, los planes y las preguntas", () => {
    const t = llmsTxt(O, FAQS);
    expect(t.startsWith("# Haceme Precio")).toBe(true);
    expect(t).toContain("$10.000 por mes");
    expect(t).toContain(FAQS[0][0]);
  });
});

describe("IndexNow", () => {
  it("la clave cumple el formato del protocolo (8 a 128 letras, números o guiones)", () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
  });
  it("arma el aviso solo con direcciones propias y sin repetir", () => {
    const b = indexNowPayload(O, [`${O}/a`, `${O}/a`, "https://otro.com/x", "no es url", `${O}/b/c`]);
    expect(b.host).toBe("hacemeprecio.diegodev.com.ar");
    expect(b.keyLocation).toBe(`${O}/${INDEXNOW_KEY}.txt`);
    expect(b.urlList).toEqual([`${O}/a`, `${O}/b/c`]);
  });
});
