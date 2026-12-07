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

  srv.kill();
  console.log("Smoke test OK");
} catch (e) {
  fail(e.message);
}
