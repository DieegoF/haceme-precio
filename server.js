// Servidor de la web en Railway.
// - Sirve la app (carpeta dist).
// - Para los links públicos (/vendedor y /vendedor/producto) agrega las etiquetas Open Graph
//   con foto, título y precio, así WhatsApp, Instagram y Facebook muestran la vista previa.
//   Esas apps no ejecutan JavaScript: por eso se arma acá y no en el navegador.
// - SEO/AEO: buscadores y bots de IA tampoco ejecutan JavaScript. Por eso el servidor manda
//   título, canónica, datos estructurados (schema.org), el HTML ya armado de las páginas públicas
//   (dist/prerendered.json), robots.txt, sitemap.xml, llms.txt y 404 de verdad.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseReelUrl, validReelId } from "./src/lib/reels.js";
import { SITE, STATIC_PAGES, DEMO_SELLERS, isAppPath, isNoindexPath, robotsTxt, sitemapXml, llmsTxt, homeJsonLd, productJsonLd, storeJsonLd, jsonLdScript, INDEXNOW_KEY, INDEXNOW_ENDPOINT, indexNowPayload } from "./src/lib/seo.js";
import { FAQS } from "./src/lib/faqs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, "dist");
const INDEX = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
// HTML ya armado de la landing, ayuda y legales (lo genera scripts/prerender.mjs en el build).
const PRERENDERED = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(DIST, "prerendered.json"), "utf8")); } catch { return {}; }
})();
// Dirección oficial del sitio: canónicas y sitemap. Las vistas previas de los PR y la dirección de
// Railway no se indexan (serían contenido duplicado).
const SITE_HOST = (process.env.SITE_HOST || SITE.host).toLowerCase();
const ORIGIN = `https://${SITE_HOST}`;
// Claves públicas: solo leen lo que RLS deja ver a cualquiera. Misma regla que el frontend:
// los dominios de producción usan la base real; el resto (vistas previas, Railway) la de pruebas.
const PROD_HOSTS = (process.env.VITE_PROD_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const DB = {
  dev: { url: process.env.VITE_SUPABASE_URL, key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  prod: { url: process.env.VITE_SUPABASE_URL_PROD, key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY_PROD },
};
const hostOf = (host) => String(host || "").split(":")[0].toLowerCase();
const isIndexable = (host) => hostOf(host) === SITE_HOST;
const dbFor = (host) => {
  const h = String(host || "").split(":")[0].toLowerCase();
  return PROD_HOSTS.includes(h) && DB.prod.url && DB.prod.key ? "prod" : "dev";
};
const RESERVED = new Set(["panel", "ingresar", "demo", "estado", "assets", "admin", "api", "ayuda", "terminos", "privacidad", "planes", "precios", "login", "app", "www", "hacemeprecio", "haceme-precio", "soporte", "contacto", "baja", "arrepentimiento", "pedido", "pedidos"]);
const SLUG = /^[a-z0-9-]{3,80}$/;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-AR");

// Cache corto en memoria para no consultar Supabase en cada vista previa.
const cache = new Map();
async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await fn().catch(() => null);
  cache.set(key, { value, until: Date.now() + 60_000 });
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return value;
}

async function rest(env, q) {
  const { url, key } = DB[env];
  const r = await fetch(`${url}/rest/v1/${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(2500) });
  if (!r.ok) return null;
  return r.json();
}

async function metaFor(urlPath, env) {
  if (!DB[env].url || !DB[env].key) return null;
  const parts = urlPath.split("/").filter(Boolean).map((p) => decodeURIComponent(p).toLowerCase());
  if (!parts.length || parts.length > 2 || RESERVED.has(parts[0]) || !parts.every((p) => SLUG.test(p))) return null;
  const [sellerSlug, productSlug] = parts;
  if (productSlug) {
    const rows = await cached(`${env}:p:${sellerSlug}/${productSlug}`, () =>
      rest(env, `products?select=title,list_price,photos,description,status,sellers!inner(name,slug)&slug=eq.${productSlug}&sellers.slug=eq.${sellerSlug}&status=in.(activa,vendida)&limit=1`));
    if (Array.isArray(rows) && !rows.length) return { notFound: true };
    const p = rows?.[0];
    if (!p) return null;
    const sold = p.status === "vendida";
    return {
      title: `${p.title} · ${sold ? "Vendido" : money(p.list_price)}`,
      description: sold ? `Ya se vendió. Mirá lo que tiene ${p.sellers.name} en Haceme Precio.` : `Hacé tu oferta sin vueltas. Lo vende ${p.sellers.name}.${p.description ? " " + p.description.replace(/\s+/g, " ").slice(0, 140) : ""}`,
      image: p.photos?.[0],
      product: p,
    };
  }
  const rows = await cached(`${env}:s:${sellerSlug}`, () => rest(env, `sellers?select=name,slug,stores(tagline,logo_url,banner_url)&slug=eq.${sellerSlug}&limit=1`));
  if (Array.isArray(rows) && !rows.length) return { notFound: true };
  const s = rows?.[0];
  if (!s) return null;
  const st = Array.isArray(s.stores) ? s.stores[0] : s.stores;
  return { title: `${s.name} · Haceme Precio`, description: st?.tagline || `Mirá lo que vende ${s.name} y hacé tu oferta.`, image: st?.banner_url || st?.logo_url, store: { name: s.name, tagline: st?.tagline } };
}

// ---------------------------------------------------------------------
// Videos de la tienda (TikTok e Instagram) con los oEmbed públicos de cada red.
// Solo consultamos tiktok.com y graph.facebook.com con ids validados: nada de URLs arbitrarias.
// ---------------------------------------------------------------------
const reelCache = new Map();
async function reelCached(key, ms, fn) {
  const hit = reelCache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await fn().catch(() => null);
  reelCache.set(key, { value, until: Date.now() + (value ? ms : 60_000) });
  if (reelCache.size > 3000) reelCache.delete(reelCache.keys().next().value);
  return value;
}
const UA = { "User-Agent": "Mozilla/5.0 (compatible; HacemePrecio/1.0; +https://hacemeprecio.diegodev.com.ar)" };

// Links cortos de TikTok: seguimos la redirección (solo dentro de tiktok.com) hasta el link del video.
async function resolveTiktokShort(url) {
  let current = url;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(current, { redirect: "manual", headers: UA, signal: AbortSignal.timeout(4000) });
    const next = r.headers.get("location");
    if (!next) return null;
    const abs = new URL(next, current);
    if (!/(^|\.)tiktok\.com$/i.test(abs.hostname)) return null;
    const parsed = parseReelUrl(abs.href);
    if (parsed && !parsed.short) return parsed;
    current = abs.href;
  }
  return null;
}

async function oembed(reel) {
  const target = reel.platform === "tiktok"
    ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(reel.url || `https://www.tiktok.com/video/${reel.id}`)}`
    : `https://graph.facebook.com/v25.0/instagram_oembed?url=${encodeURIComponent(`https://www.instagram.com/${reel.kind || "reel"}/${reel.id}/`)}`;
  const r = await fetch(target, { headers: UA, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const j = await r.json();
  return { title: j.title || null, author: j.author_name || null, thumbnail: j.thumbnail_url || null };
}

const reelKey = (reel) => `${reel.platform}:${reel.id}`;

// Contenido visible mientras carga la app en las páginas de vendedores y productos: los buscadores
// leen esto (es lo mismo que después muestra React). Estilos en línea porque todavía no cargó el CSS.
function sellerProductBody(meta, urlPath) {
  const box = 'style="max-width:520px;margin:0 auto;padding:32px 20px;font-family:Manrope,Inter,system-ui,sans-serif;color:#1C1B19;background:#FAF9F7;min-height:100vh"';
  if (meta.product) {
    const p = meta.product;
    const sellerSlug = urlPath.split("/").filter(Boolean)[0];
    return `<main ${box}>
      ${meta.image ? `<img src="${esc(meta.image)}" alt="${esc(p.title)}" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:20px" />` : ""}
      <h1 style="font-size:26px;font-weight:800;margin:20px 0 6px">${esc(p.title)}</h1>
      <p style="font-size:22px;font-weight:800;color:#2443B5;margin:0">${p.status === "vendida" ? "Vendido" : esc(money(p.list_price))}</p>
      ${p.description ? `<p style="font-size:15px;line-height:1.5;color:#52525b">${esc(String(p.description).slice(0, 600))}</p>` : ""}
      <p style="font-size:14px;color:#52525b">Lo vende <a href="/${esc(sellerSlug)}" style="color:#2443B5">${esc(p.sellers?.name)}</a> en Haceme Precio. Podés hacerle una oferta.</p>
    </main>`;
  }
  return `<main ${box}>
      ${meta.image ? `<img src="${esc(meta.image)}" alt="${esc(meta.store.name)}" style="width:100%;border-radius:20px" />` : ""}
      <h1 style="font-size:28px;font-weight:800;margin:20px 0 6px">${esc(meta.store.name)}</h1>
      <p style="font-size:15px;line-height:1.5;color:#52525b">${esc(meta.description)}</p>
    </main>`;
}

// Arma el HTML de cada dirección: título, descripción, canónica, Open Graph, datos estructurados,
// robots y, si hay, el contenido ya armado dentro de #root.
function render({ meta, urlPath, indexable }) {
  const page = STATIC_PAGES[urlPath];
  const noindex = !indexable || isNoindexPath(urlPath) || meta?.notFound;
  const info = meta && !meta.notFound ? meta : page ? { title: page.title, description: page.description, image: `${ORIGIN}/icono-512.png` } : null;
  const canonical = `${ORIGIN}${urlPath === "/" ? "/" : urlPath.replace(/\/+$/, "")}`;
  const tags = [];
  if (noindex) tags.push(`<meta name="robots" content="noindex" />`);
  else tags.push(`<link rel="canonical" href="${esc(canonical)}" />`);
  if (info) {
    tags.push(
      `<meta property="og:type" content="${meta?.product ? "product" : "website"}" />`,
      `<meta property="og:site_name" content="Haceme Precio" />`,
      `<meta property="og:locale" content="es_AR" />`,
      `<meta property="og:title" content="${esc(info.title)}" />`,
      `<meta property="og:description" content="${esc(info.description)}" />`,
      `<meta property="og:url" content="${esc(canonical)}" />`,
      info.image && `<meta property="og:image" content="${esc(info.image)}" />`,
      `<meta name="twitter:card" content="${meta?.image ? "summary_large_image" : "summary"}" />`,
    );
  }
  if (!noindex) {
    if (urlPath === "/") tags.push(jsonLdScript(homeJsonLd(ORIGIN, FAQS)));
    else if (meta?.product) tags.push(jsonLdScript(productJsonLd(canonical, meta.product)));
    else if (meta?.store) tags.push(jsonLdScript(storeJsonLd(canonical, { ...meta.store, image: meta.image })));
  }
  let html = INDEX;
  if (info) {
    html = html
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(info.title)}</title>`)
      .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(info.description)}" />`);
  }
  html = html.replace("</head>", `    ${tags.filter(Boolean).join("\n    ")}\n  </head>`);
  const body = PRERENDERED[urlPath] || (meta?.product || meta?.store ? sellerProductBody(meta, urlPath) : null);
  if (body) html = html.replace(/<div id="root">[\s\S]*?<\/div>\s*<\/div>/, () => `<div id="root">${body}</div>`);
  return html;
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", true); // Railway termina HTTPS adelante: así req.protocol da "https"
// El service worker no se cachea: así cada versión nueva de los avisos llega enseguida.
app.get("/sw.js", (_req, res) => res.set("Cache-Control", "no-cache").type("application/javascript").sendFile(path.join(DIST, "sw.js")));
app.get("/manifest.webmanifest", (_req, res) => res.set("Cache-Control", "no-cache").type("application/manifest+json").sendFile(path.join(DIST, "manifest.webmanifest")));
app.use("/assets", express.static(path.join(DIST, "assets"), { immutable: true, maxAge: "1y" }));
app.use(express.static(DIST, { index: false, maxAge: "1h" }));
app.get("/healthz", (_req, res) => res.type("text").send("ok"));

app.get("/robots.txt", (req, res) => {
  res.set("Cache-Control", "public, max-age=3600").type("text/plain").send(robotsTxt(ORIGIN, isIndexable(req.get("host"))));
});

app.get("/llms.txt", (_req, res) => {
  res.set("Cache-Control", "public, max-age=3600").type("text/plain; charset=utf-8").send(llmsTxt(ORIGIN, FAQS));
});

// Direcciones públicas: páginas fijas + vidrieras + productos activos (sin las tiendas demo).
// Las usan el sitemap y el aviso inicial de IndexNow.
async function publicUrls(env, { fresh = false } = {}) {
  const urls = Object.entries(STATIC_PAGES).map(([p, page]) => ({ loc: `${ORIGIN}${p}`, priority: page.priority }));
  if (!DB[env].url || !DB[env].key) return urls;
  const q = (key, query) => (fresh ? rest(env, query).catch(() => null) : cached(key, () => rest(env, query)));
  const [sellers, products] = await Promise.all([
    q(`${env}:sitemap:sellers`, "sellers?select=slug&limit=5000"),
    q(`${env}:sitemap:products`, "products?select=slug,sellers!inner(slug)&status=eq.activa&limit=20000"),
  ]);
  for (const s of sellers || []) if (s.slug && !DEMO_SELLERS.has(s.slug)) urls.push({ loc: `${ORIGIN}/${s.slug}`, priority: "0.7" });
  for (const p of products || []) {
    const seller = p.sellers?.slug;
    if (p.slug && seller && !DEMO_SELLERS.has(seller)) urls.push({ loc: `${ORIGIN}/${seller}/${p.slug}`, priority: "0.6" });
  }
  return urls;
}

app.get("/sitemap.xml", async (req, res) => {
  const urls = await publicUrls(dbFor(req.get("host")));
  res.set("Cache-Control", "public, max-age=900").type("application/xml").send(sitemapXml(urls));
});

// IndexNow: archivo con la clave (prueba que el sitio es nuestro).
app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => res.set("Cache-Control", "public, max-age=86400").type("text/plain").send(INDEXNOW_KEY));

// El panel pega un link: devolvemos qué video es, con título y autor si la red los da.
app.get("/api/reels/info", async (req, res) => {
  res.set("Cache-Control", "no-store");
  let reel = parseReelUrl(String(req.query.url || "").slice(0, 600));
  if (reel?.short) reel = await reelCached(`short:${reel.url}`, 86_400_000, () => resolveTiktokShort(reel.url));
  if (!reel) return res.status(400).json({ error: "LINK" });
  const info = await reelCached(`info:${reelKey(reel)}`, 2 * 3_600_000, () => oembed(reel));
  res.json({ platform: reel.platform, id: reel.id, kind: reel.kind, url: reel.url, title: info?.title || null, author: info?.author || null, checked: Boolean(info) });
});

// Portada del video: la red la entrega con una dirección que vence, así que la pedimos fresca y redirigimos.
app.get("/api/reels/thumb", async (req, res) => {
  const platform = String(req.query.p || ""), id = String(req.query.id || "");
  if (!validReelId(platform, id)) return res.status(400).end();
  let reel = { platform, id, kind: platform === "instagram" && ["p", "tv"].includes(req.query.k) ? req.query.k : "reel" };
  if (platform === "tiktok") {
    const fromUrl = parseReelUrl(String(req.query.u || ""));
    reel = fromUrl && !fromUrl.short && fromUrl.id === id ? fromUrl : { ...reel, url: `https://www.tiktok.com/video/${id}` };
  }
  const info = await reelCached(`info:${reelKey(reel)}`, 2 * 3_600_000, () => oembed(reel));
  if (!info?.thumbnail || !/^https:\/\//.test(info.thumbnail)) return res.status(404).set("Cache-Control", "public, max-age=600").end();
  res.set("Cache-Control", "public, max-age=1800").redirect(302, info.thumbnail);
});
app.use("/api", (_req, res) => res.status(404).json({ error: "NOT_FOUND" }));
app.get("*", async (req, res) => {
  const urlPath = req.path;
  const meta = await metaFor(urlPath, dbFor(req.get("host"))).catch(() => null);
  // 404 de verdad: más de 2 partes que no son de la app, archivos que no existen (.php, .txt…)
  // o un vendedor/producto que la base confirma que no existe.
  const parts = urlPath.split("/").filter(Boolean);
  const unknown = !isAppPath(urlPath) && (parts.length > 2 || /\.[a-z0-9]{2,5}$/i.test(urlPath) || meta?.notFound);
  const indexable = isIndexable(req.get("host"));
  if (!indexable) res.set("X-Robots-Tag", "noindex");
  res.status(unknown ? 404 : 200).set("Cache-Control", "no-cache").type("html").send(render({ meta: unknown ? { notFound: true } : meta, urlPath, indexable }));
});

// ---------------------------------------------------------------------
// IndexNow: solo en producción de Railway (las vistas previas no avisan nada).
// Al arrancar avisa todas las direcciones públicas; después, cada 10 minutos, solo lo que cambió
// (productos y vidrieras con updated_at nuevo, incluidos los pausados o vendidos, para que el
// buscador actualice o saque esa página). Si algo falla, se reintenta en la vuelta siguiente.
// ---------------------------------------------------------------------
const INDEXNOW_ON = process.env.RAILWAY_ENVIRONMENT_NAME === "production" && process.env.INDEXNOW !== "off";
let indexNowSince = null;

async function indexNowSend(urls) {
  const body = indexNowPayload(ORIGIN, urls);
  if (!body.urlList.length) return true;
  const r = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  console.log(`IndexNow: ${body.urlList.length} direcciones → ${r.status}`);
  return r.ok;
}

async function indexNowTick() {
  const env = dbFor(SITE_HOST);
  const startedAt = new Date(Date.now() - 2 * 60_000).toISOString(); // 2 min de margen por relojes
  try {
    let urls;
    if (!indexNowSince) {
      urls = (await publicUrls(env, { fresh: true })).map((u) => u.loc);
    } else {
      if (!DB[env].url || !DB[env].key) return;
      const since = encodeURIComponent(indexNowSince);
      const [sellers, products] = await Promise.all([
        rest(env, `sellers?select=slug&updated_at=gt.${since}&limit=1000`),
        rest(env, `products?select=slug,sellers!inner(slug)&updated_at=gt.${since}&limit=5000`),
      ]);
      if (!sellers || !products) return; // la base no respondió: reintenta en la próxima vuelta
      urls = [
        ...sellers.filter((s) => s.slug && !DEMO_SELLERS.has(s.slug)).map((s) => `${ORIGIN}/${s.slug}`),
        ...products.filter((p) => p.slug && p.sellers?.slug && !DEMO_SELLERS.has(p.sellers.slug)).map((p) => `${ORIGIN}/${p.sellers.slug}/${p.slug}`),
      ];
    }
    if (await indexNowSend(urls)) indexNowSince = startedAt;
  } catch (e) {
    console.log(`IndexNow: no se pudo avisar (${e.message})`);
  }
}

if (INDEXNOW_ON) {
  setTimeout(indexNowTick, 30_000).unref();
  setInterval(indexNowTick, 10 * 60_000).unref();
}

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Haceme Precio escuchando en el puerto ${port}`));
