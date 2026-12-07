// Videos de la tienda (reels de Instagram y videos de TikTok).
// El dueño pega el link de su red; acá lo reconocemos y armamos el reproductor oficial (iframe).
// No se descarga ni se guarda el video: sigue alojado en Instagram o TikTok.
// Lo usan el navegador y server.js, así que no importa nada del navegador ni de Supabase.

export const MAX_REELS = 12;

export const PLATFORMS = {
  tiktok: { name: "TikTok" },
  instagram: { name: "Instagram" },
};

const TIKTOK_ID = /^[0-9]{8,25}$/;
const IG_CODE = /^[A-Za-z0-9_-]{5,40}$/;
// Links cortos de TikTok (vm.tiktok.com/xxx, vt.tiktok.com/xxx, tiktok.com/t/xxx): hay que seguir la redirección en el servidor.
const TIKTOK_SHORT_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com"]);

function toUrl(raw) {
  let s = String(raw || "").trim();
  if (!s) return null;
  // A veces pegan el texto completo de «Compartir»: nos quedamos con el primer link.
  const found = s.match(/https?:\/\/\S+/i);
  if (found) s = found[0];
  else if (/^(www\.|m\.|vm\.|vt\.)?(tiktok|instagram)\.com\//i.test(s)) s = "https://" + s;
  try { return new URL(s); } catch { return null; }
}

// Devuelve { platform, id, kind, url } o, para links cortos de TikTok, { platform: "tiktok", short: true, url }.
// null si no es un video de TikTok o de Instagram.
export function parseReelUrl(raw) {
  const u = toUrl(raw);
  if (!u || !/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const parts = u.pathname.split("/").filter(Boolean);

  if (TIKTOK_SHORT_HOSTS.has(host) && parts[0]) return { platform: "tiktok", short: true, url: `https://${host}/${parts[0]}/` };
  if (host === "tiktok.com") {
    if (parts[0] === "t" && parts[1]) return { platform: "tiktok", short: true, url: `https://www.tiktok.com/t/${parts[1]}/` };
    const i = parts.indexOf("video");
    const id = i >= 0 ? parts[i + 1] : parts[0] === "embed" ? parts[parts.length - 1] : null;
    if (id && TIKTOK_ID.test(id)) {
      const user = parts[0]?.startsWith("@") ? parts[0] : null;
      return { platform: "tiktok", id, kind: "video", url: user ? `https://www.tiktok.com/${user}/video/${id}` : `https://www.tiktok.com/video/${id}` };
    }
    return null;
  }
  if (host === "instagram.com") {
    // /reel/CODE, /reels/CODE, /p/CODE, /tv/CODE y también /usuario/reel/CODE
    const i = parts.findIndex((p) => ["reel", "reels", "p", "tv"].includes(p));
    const code = i >= 0 ? parts[i + 1] : null;
    if (!code || !IG_CODE.test(code)) return null;
    const kind = parts[i] === "p" ? "p" : parts[i] === "tv" ? "tv" : "reel";
    return { platform: "instagram", id: code, kind, url: `https://www.instagram.com/${kind}/${code}/` };
  }
  return null;
}

// ¿Es un id válido para guardar? (lo mismo chequea la base)
export function validReelId(platform, id) {
  return platform === "tiktok" ? TIKTOK_ID.test(id || "") : platform === "instagram" ? IG_CODE.test(id || "") : false;
}

// Reproductor oficial embebido. Solo se carga de a uno (en el visor), nunca en la fila de portadas.
export function playerSrc(reel) {
  if (!reel || !validReelId(reel.platform, reel.video_id)) return null;
  if (reel.platform === "tiktok") {
    const q = new URLSearchParams({ autoplay: "1", loop: "1", music_info: "0", description: "0", rel: "0", native_context_menu: "0", closed_caption: "0" });
    return `https://www.tiktok.com/player/v1/${reel.video_id}?${q}`;
  }
  const kind = ["p", "tv"].includes(reel.kind) ? reel.kind : "reel";
  return `https://www.instagram.com/${kind}/${reel.video_id}/embed/`;
}

// Reproductor quieto (sin autoplay ni controles) para usar como portada cuando la red no da imagen.
export function previewSrc(reel) {
  if (!reel || !validReelId(reel.platform, reel.video_id)) return null;
  if (reel.platform === "instagram") return playerSrc(reel);
  const q = new URLSearchParams({ autoplay: "0", controls: "0", progress_bar: "0", play_button: "0", volume_control: "0", fullscreen_button: "0", timestamp: "0", music_info: "0", description: "0", rel: "0", native_context_menu: "0", closed_caption: "0" });
  return `https://www.tiktok.com/player/v1/${reel.video_id}?${q}`;
}

// Link para abrir el video en la app de la red.
export function openUrl(reel) {
  if (!reel) return null;
  if (reel.url) return reel.url;
  return reel.platform === "tiktok" ? `https://www.tiktok.com/video/${reel.video_id}` : `https://www.instagram.com/reel/${reel.video_id}/`;
}

// Portada: la pide nuestro servidor a la red cada vez que hace falta (las de Instagram y TikTok vencen).
export function thumbSrc(reel) {
  if (!reel || !validReelId(reel.platform, reel.video_id)) return null;
  const q = new URLSearchParams({ p: reel.platform, id: reel.video_id });
  if (reel.platform === "tiktok" && reel.url) q.set("u", reel.url);
  if (reel.platform === "instagram" && reel.kind && reel.kind !== "reel") q.set("k", reel.kind);
  return `/api/reels/thumb?${q}`;
}

// Mover un elemento de lugar (para ordenar los videos en el panel).
export function move(list, from, to) {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}
