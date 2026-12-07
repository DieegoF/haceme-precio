import { supabase } from "./supabase.js";

// Lecturas públicas (sin sesión). RLS solo deja ver vendedores con perfil y productos activos o vendidos.
export async function getSellerBySlug(slug) {
  const { data } = await supabase.from("sellers")
    .select("id, name, slug, is_store, is_demo, phone_verified, created_at, features, stores(tagline, address, hours, whatsapp, logo_url, banner_url, banner_pos, color, pickup, shipping_enabled, shipping_note, free_ship_from, promo, faq, accepts_mp, accepts_transfer, ready)")
    .eq("slug", slug).maybeSingle();
  if (!data) return null;
  const store = Array.isArray(data.stores) ? data.stores[0] : data.stores;
  // Promo apagada desde Funciones: no se muestra (el servidor tampoco la aplica).
  const st = store && data.features?.promo === false ? { ...store, promo: null } : store;
  return { ...data, store: data.is_store && st?.ready ? st : null };
}

export async function getProduct(sellerId, slug) {
  const { data } = await supabase.from("products")
    .select("id, slug, title, description, category, collection, condition, mode, list_price, compare_at, photos, color_photos, has_variants, liquidation, qty_tiers, stock, location, shipping_enabled, shipping_note, status, created_at, product_variants(color, size, stock)")
    .eq("seller_id", sellerId).eq("slug", slug).in("status", ["activa", "vendida"]).maybeSingle();
  return data;
}

export async function getSellerProducts(sellerId) {
  const { data } = await supabase.from("products")
    .select("id, slug, title, list_price, compare_at, photos, status, condition, mode, collection, liquidation, stock")
    .eq("seller_id", sellerId).in("status", ["activa", "vendida"])
    .order("status", { ascending: true }).order("created_at", { ascending: false });
  return data || [];
}

// Videos de la tienda (reels / TikToks), en el orden que eligió el dueño.
export async function getStoreReels(sellerId) {
  const { data } = await supabase.from("store_reels")
    .select("id, platform, video_id, kind, url, title, position, products(slug, title, photos, status)")
    .eq("seller_id", sellerId).order("position", { ascending: true }).order("created_at", { ascending: true });
  return (data || []).map((r) => ({ ...r, product: r.products && r.products.status === "activa" ? r.products : null }));
}
