// Después de `vite build`: arma el HTML de las páginas públicas y lo guarda en dist/prerendered.json.
// server.js lo pone dentro de <div id="root"> al servir esas páginas.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(root, "dist");
const SSR = path.join(root, "dist-ssr", "prerender.js");

const { render, paths } = await import(pathToFileURL(SSR).href);

// Los logos son imágenes en base64 (unos 45 KB cada una): en el HTML las cambiamos por un archivo
// para que la página no pese de más. Mismo contenido, misma imagen.
const images = new Map();
function externalizeImages(html) {
  return html.replace(/src="data:image\/(png|jpeg|webp|svg\+xml);base64,([^"]+)"/g, (_m, type, b64) => {
    const ext = type === "svg+xml" ? "svg" : type === "jpeg" ? "jpg" : type;
    const name = `img-${createHash("sha1").update(b64).digest("hex").slice(0, 10)}.${ext}`;
    if (!images.has(name)) {
      fs.mkdirSync(path.join(DIST, "prerender"), { recursive: true });
      fs.writeFileSync(path.join(DIST, "prerender", name), Buffer.from(b64, "base64"));
      images.set(name, true);
    }
    return `src="/prerender/${name}"`;
  });
}

const out = {};
for (const p of paths) {
  out[p] = externalizeImages(render(p));
  console.log(`✓ prerender ${p} (${Math.round(out[p].length / 1024)} KB)`);
}
fs.writeFileSync(path.join(DIST, "prerendered.json"), JSON.stringify(out));
fs.rmSync(path.join(root, "dist-ssr"), { recursive: true, force: true });
