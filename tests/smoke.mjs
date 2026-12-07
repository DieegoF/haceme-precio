// Smoke test: levanta el servidor de producción (server.js + dist) y revisa que responda.
// Corre después de `npm run build`. Sin variables de Supabase: prueba que la app arranca igual.
import { spawn } from "node:child_process";

const PORT = 4173 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ["server.js"], { env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "pipe", "inherit"] });

const fail = (msg) => { console.error(`✗ ${msg}`); srv.kill(); process.exit(1); };
const ok = (msg) => console.log(`✓ ${msg}`);

async function waitUp() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${base}/healthz`)).ok) return; } catch { /* todavía arrancando */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  fail("el servidor no arrancó en 10 segundos");
}

try {
  await waitUp();
  ok("/healthz responde");

  const home = await fetch(`${base}/`);
  const html = await home.text();
  if (home.status !== 200 || !html.includes('<div id="root">')) fail("la home no devuelve la app");
  ok("la home devuelve la app");

  const asset = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  if (!asset || !(await fetch(base + asset)).ok) fail("no se sirve el JS del build");
  ok("se sirve el JS del build");

  const deep = await fetch(`${base}/panel/productos`);
  if (deep.status !== 200) fail("las rutas internas no caen en la app");
  ok("las rutas internas cargan la app");

  const sw = await fetch(`${base}/sw.js`);
  if (!sw.ok || sw.headers.get("cache-control") !== "no-cache") fail("el service worker no se sirve sin cache");
  ok("el service worker se sirve sin cache");

  const reel = await fetch(`${base}/api/reels/info?url=${encodeURIComponent("https://example.com/no-es-video")}`);
  if (reel.status !== 400) fail("/api/reels/info no rechaza links que no son videos");
  const thumb = await fetch(`${base}/api/reels/thumb?p=tiktok&id=abc`);
  if (thumb.status !== 400) fail("/api/reels/thumb no valida el id");
  const api404 = await fetch(`${base}/api/nada`);
  if (api404.status !== 404) fail("las rutas /api desconocidas no dan 404");
  ok("la API de videos valida lo que recibe");

  // SEO/AEO: en un host que no es el oficial (como acá) no se indexa nada.
  const robots = await fetch(`${base}/robots.txt`);
  if (!robots.ok || !(await robots.text()).includes("Disallow: /")) fail("robots.txt no bloquea las vistas previas");
  const sitemap = await fetch(`${base}/sitemap.xml`);
  if (!sitemap.ok || !(await sitemap.text()).includes("<urlset")) fail("sitemap.xml no responde");
  const llms = await fetch(`${base}/llms.txt`);
  if (!llms.ok || !(await llms.text()).startsWith("# Haceme Precio")) fail("llms.txt no responde");
  if (!/<h1[^>]*>Vendé sin contestar/.test(html)) fail("la home no trae el contenido ya armado (prerender)");
  if (!html.includes("application/ld+json") && !html.includes('name="robots"')) fail("la home no trae metadatos SEO");
  if ((await fetch(`${base}/a/b/c`)).status !== 404) fail("las direcciones que no existen no dan 404");
  if ((await fetch(`${base}/wp-login.php`)).status !== 404) fail("los archivos que no existen no dan 404");
  ok("SEO: robots, sitemap, llms.txt, prerender y 404");

  const { INDEXNOW_KEY } = await import("../src/lib/seo.js");
  const keyFile = await fetch(`${base}/${INDEXNOW_KEY}.txt`);
  if (!keyFile.ok || (await keyFile.text()) !== INDEXNOW_KEY) fail("no se publica la clave de IndexNow");
  ok("IndexNow: se publica la clave");

  srv.kill();
  console.log("Smoke test OK");
} catch (e) {
  fail(e.message);
}
