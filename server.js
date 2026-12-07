// Servidor de la web en Railway.
// - Sirve la app (carpeta dist).
// - Para los links públicos (/vendedor y /vendedor/producto) agrega las etiquetas Open Graph
//   con foto, título y precio, así WhatsApp, Instagram y Facebook muestran la vista previa.
//   Esas apps no ejecutan JavaScript: por eso se arma acá y no en el navegador.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseReelUrl, validReelId } from "./src/lib/reels.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, "dist");
const INDEX = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
// Claves públicas: solo leen lo que RLS deja ver a cualquiera. Misma regla que el frontend:
// los dominios de producción usan la base real; el resto (vistas previas, Railway) la de pruebas.
const PROD_HOSTS = (process.env.VITE_PROD_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const DB = {
  dev: { url: process.env.VITE_SUPABASE_URL, key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  prod: { url: process.env.VITE_SUPABASE_URL_PROD, key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY_PROD },
};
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
      rest(env, `products?select=title,list_price,photos,description,status,sellers!inner(name,slug)&slug=eq.${productSlug}&sellers.slug=eq.${sellerSlug}&limit=1`));
    const p = rows?.[0];
    if (!p) return null;
    const sold = p.status === "vendida";
    return {
      title: `${p.title} · ${sold ? "Vendido" : money(p.list_price)}`,
      description: sold ? `Ya se vendió. Mirá lo que tiene ${p.sellers.name} en Haceme Precio.` : `Hacé tu oferta sin vueltas. Lo vende ${p.sellers.name}.${p.description ? " " + p.description.replace(/\s+/g, " ").slice(0, 140) : ""}`,
      image: p.photos?.[0],
    };
  }
  const rows = await cached(`${env}:s:${sellerSlug}`, () => rest(env, `sellers?select=name,slug,stores(tagline,logo_url,banner_url)&slug=eq.${sellerSlug}&limit=1`));
  const s = rows?.[0];
  if (!s) return null;
  const st = Array.isArray(s.stores) ? s.stores[0] : s.stores;
  return { title: `${s.name} · Haceme Precio`, description: st?.tagline || `Mirá lo que vende ${s.name} y hacé tu oferta.`, image: st?.banner_url || st?.logo_url };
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

function render(meta, url) {
  if (!meta) return INDEX;
  const tags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Haceme Precio" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    meta.image && `<meta property="og:image" content="${esc(meta.image)}" />`,
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`,
  ].filter(Boolean).join("\n    ");
  return INDEX
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(meta.description)}" />`)
    .replace("</head>", `    ${tags}\n  </head>`);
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
  const meta = await metaFor(req.path, dbFor(req.get("host"))).catch(() => null);
  res.set("Cache-Control", "no-cache").type("html").send(render(meta, `${req.protocol}://${req.get("host")}${req.originalUrl}`));
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Haceme Precio escuchando en el puerto ${port}`));
