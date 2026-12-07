// SEO y AEO (buscadores y respuestas de IA). JS puro: lo usan el servidor (server.js) y los tests.
// Los buscadores y los bots de IA casi no ejecutan JavaScript: todo lo que necesitan leer
// (títulos, datos estructurados, robots, sitemap, llms.txt) se arma acá y lo manda el servidor.

export const SITE = {
  name: "Haceme Precio",
  // Dirección oficial: las URL canónicas y el sitemap siempre apuntan acá (se cambia con SITE_HOST).
  host: "hacemeprecio.diegodev.com.ar",
  tagline: "Vendé por WhatsApp, Instagram y Marketplace con un link",
  description:
    "Tu tienda con un link para vender por WhatsApp, Instagram y Marketplace. Te hacen ofertas, vos ponés un mínimo oculto y cobrás con Mercado Pago. Empezá gratis.",
  whatsapp: "5491124555499",
  instagram: "https://www.instagram.com/diegodev.ar/",
  author: "diegodev",
  authorUrl: "https://diegodev.com.ar",
};

// Precios públicos de los planes (los mismos que la landing y CLAUDE.md).
export const PLAN_PRICES = [
  { name: "Gratis", price: 0, note: "Sin costo fijo. 3% solo en ventas cobradas con Mercado Pago dentro de la app, desde el 1/1/2027." },
  { name: "Básico", price: 10000, note: "Sin comisión. 15 días de prueba." },
  { name: "Tienda", price: 40000, note: "Para locales y marcas: talles, stock, carrito y pedidos. Sin comisión. 15 días de prueba." },
];

// Páginas públicas con contenido propio. Son las que van al sitemap y se arman en el build (prerender).
export const STATIC_PAGES = {
  "/": {
    title: `${SITE.name} · ${SITE.tagline}`,
    description: SITE.description,
    priority: "1.0",
  },
  "/ayuda": {
    title: `Ayuda y preguntas frecuentes · ${SITE.name}`,
    description: "Cómo funciona Haceme Precio: cómo empezar, cuánto sale, cómo cobrar con Mercado Pago, ofertas, contraofertas y precio mínimo oculto.",
    priority: "0.8",
  },
  "/terminos": {
    title: `Términos y condiciones · ${SITE.name}`,
    description: "Términos y condiciones de uso de Haceme Precio.",
    priority: "0.3",
  },
  "/privacidad": {
    title: `Política de privacidad · ${SITE.name}`,
    description: "Cómo Haceme Precio cuida y usa tus datos.",
    priority: "0.3",
  },
};

// Primeras partes de la dirección que son de la app (no son tiendas de vendedores).
export const APP_SEGMENTS = new Set(["ingresar", "panel", "demo", "admin", "estado", "ayuda", "terminos", "privacidad", "arrepentimiento", "baja", "pedido"]);
// Lo privado o sin valor para un buscador: se sirve con «noindex».
export const NOINDEX_SEGMENTS = new Set(["ingresar", "panel", "demo", "admin", "estado", "arrepentimiento", "baja", "pedido"]);
// Tiendas de demostración: se pueden visitar, pero no se indexan ni van al sitemap.
export const DEMO_SELLERS = new Set(["tienda-demo", "vendedor-demo"]);

const firstSegment = (path) => String(path || "/").split("/").filter(Boolean)[0]?.toLowerCase() || "";

// ¿Esta dirección no debe aparecer en buscadores?
export function isNoindexPath(path) {
  const first = firstSegment(path);
  return NOINDEX_SEGMENTS.has(first) || DEMO_SELLERS.has(first);
}

// ¿La dirección es una ruta conocida de la app (no una tienda)?
export function isAppPath(path) {
  const parts = String(path || "/").split("/").filter(Boolean);
  if (!parts.length) return true;
  return APP_SEGMENTS.has(parts[0].toLowerCase());
}

export const xmlEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export function robotsTxt(origin, indexable) {
  if (!indexable) return "# Vista previa o entorno de pruebas: no indexar.\nUser-agent: *\nDisallow: /\n";
  const blocked = [...NOINDEX_SEGMENTS].map((s) => `Disallow: /${s}`).concat("Disallow: /api/");
  return [
    "# Haceme Precio. Bienvenidos los buscadores y los asistentes de IA (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended…).",
    "User-agent: *",
    "Allow: /",
    ...blocked,
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");
}

// urls: [{ loc, priority? }]
export function sitemapXml(urls) {
  const body = urls
    .map((u) => `  <url><loc>${xmlEsc(u.loc)}</loc>${u.priority ? `<priority>${u.priority}</priority>` : ""}</url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-AR");

// Resumen para asistentes de IA (formato llms.txt): qué es, para quién, cuánto sale y dónde leer más.
export function llmsTxt(origin, faqs = []) {
  const plans = PLAN_PRICES.map((p) => `- ${p.name}: ${p.price ? `${money(p.price)} por mes` : "gratis"}. ${p.note}`).join("\n");
  const qa = faqs.map(([q, a]) => `### ${q}\n${a}`).join("\n\n");
  return `# ${SITE.name}

> ${SITE.name} es una app web argentina para vender productos con un link: el vendedor publica con una foto, comparte su link por WhatsApp, Instagram o Facebook Marketplace, y los compradores ven el producto y le hacen ofertas sin descargar nada ni crear cuenta. El vendedor define un precio mínimo oculto: la app rechaza sola las ofertas más bajas y puede aceptar sola las que le sirven. Se cobra con Mercado Pago (la plata va directo a la cuenta del vendedor), por transferencia o coordinando por WhatsApp.

## Para quién es
- Personas que venden cosas por WhatsApp, Instagram o Facebook Marketplace y están cansadas de contestar «¿sigue disponible?» y «¿cuánto es lo último?».
- Locales y marcas que quieren una tienda online simple (talles, colores, stock, carrito y pedidos) sin armar un e-commerce.

## Qué hace
- Vidriera con un link propio (${origin}/nombre-del-vendedor) y página por producto.
- Ofertas y contraofertas con precio mínimo oculto que el comprador nunca ve; 12 horas para responder.
- Cobro con Mercado Pago confirmado solo por el aviso de Mercado Pago (nunca por captura).
- Avisos al celular y por mail, métricas de visitas y ofertas.
- Plan Tienda: carrito, pedidos, transferencia al alias, descuentos por cantidad y promos con cuenta regresiva.
- Funciona en el navegador del celular o la compu; no hace falta descargar una app.

## Planes (pesos argentinos)
${plans}

## Preguntas frecuentes
${qa}

## Links
- [Inicio](${origin}/): qué es, cómo funciona, planes y preguntas.
- [Ayuda](${origin}/ayuda): preguntas frecuentes para vendedores y compradores.
- [Términos](${origin}/terminos) · [Privacidad](${origin}/privacidad)
- Contacto: WhatsApp +${SITE.whatsapp} · Instagram ${SITE.instagram}
- Hecho en Berazategui, Buenos Aires, Argentina, por ${SITE.author} (${SITE.authorUrl}).
`;
}

// Datos estructurados (schema.org) de la home: organización, sitio, la app con sus planes y las preguntas.
export function homeJsonLd(origin, faqs = []) {
  const org = `${origin}/#organizacion`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": org,
        name: SITE.name,
        url: `${origin}/`,
        logo: `${origin}/icono-512.png`,
        sameAs: [SITE.instagram],
        areaServed: "AR",
        contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: `+${SITE.whatsapp}`, availableLanguage: "es" },
      },
      { "@type": "WebSite", "@id": `${origin}/#sitio`, url: `${origin}/`, name: SITE.name, inLanguage: "es-AR", publisher: { "@id": org } },
      {
        "@type": "SoftwareApplication",
        name: SITE.name,
        url: `${origin}/`,
        description: SITE.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web (celular y computadora)",
        inLanguage: "es-AR",
        publisher: { "@id": org },
        offers: PLAN_PRICES.map((p) => ({ "@type": "Offer", name: `Plan ${p.name}`, price: String(p.price), priceCurrency: "ARS", description: p.note })),
      },
      faqs.length && {
        "@type": "FAQPage",
        mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ].filter(Boolean),
  };
}

// Producto de un vendedor. p: { title, description, list_price, photos, status, sellers: { name, slug } }
export function productJsonLd(url, p) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    url,
    ...(p.description ? { description: String(p.description).slice(0, 500) } : {}),
    ...(p.photos?.length ? { image: p.photos.slice(0, 5) } : {}),
    offers: {
      "@type": "Offer",
      url,
      price: String(Math.round(Number(p.list_price) || 0)),
      priceCurrency: "ARS",
      availability: p.status === "vendida" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: p.sellers?.name },
    },
  };
}

// Vidriera de un vendedor. s: { name, tagline?, image? }
export function storeJsonLd(url, s) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: s.name,
    url,
    ...(s.tagline ? { description: s.tagline } : {}),
    ...(s.image ? { image: s.image } : {}),
  };
}

// <script> seguro: un «<» dentro de un texto no puede cerrar la etiqueta.
export const jsonLdScript = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

// ---------------------------------------------------------------------
// IndexNow: avisa a Bing (y a los buscadores que lo comparten: Yandex, Seznam, Naver…) apenas
// cambia una página, en vez de esperar a que la rastreen. Bing alimenta la búsqueda de ChatGPT.
// La clave es pública por diseño: se publica en /<clave>.txt para probar que el sitio es nuestro.
// ---------------------------------------------------------------------
export const INDEXNOW_KEY = "c5c34418215b2faf090e49d92477fade";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX_URLS = 10000; // máximo por pedido según el protocolo

// Cuerpo del aviso: solo direcciones de nuestro sitio, sin repetir, hasta el máximo permitido.
export function indexNowPayload(origin, urls, key = INDEXNOW_KEY) {
  const host = new URL(origin).host;
  const urlList = [...new Set(urls)].filter((u) => {
    try { return new URL(u).host === host; } catch { return false; }
  }).slice(0, INDEXNOW_MAX_URLS);
  return { host, key, keyLocation: `${origin}/${key}.txt`, urlList };
}
