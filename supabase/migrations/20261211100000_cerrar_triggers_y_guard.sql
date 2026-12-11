-- Revisión de seguridad (11/12/2026) a partir del chequeo de Supabase.
--
-- 1) Funciones de trigger: no tienen que poder llamarse por la API (/rest/v1/rpc/...).
--    Supabase da EXECUTE a anon y authenticated en cada función nueva del esquema public,
--    así que estas quedaron expuestas igual que handle_new_user y sync_is_store antes
--    de 20261120161000_cerrar_funciones_internas. Los triggers siguen funcionando igual:
--    los ejecuta la base, no el usuario.
revoke execute on function public.sync_accepts_transfer() from public, anon, authenticated;
revoke execute on function public.check_rules() from public, anon, authenticated;
revoke execute on function public.clear_paused_by_plan() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.validate_store_extras() from public, anon, authenticated;

-- 2) admin_guard() solo la llaman otras funciones SECURITY DEFINER del panel admin
--    (corren como dueño de la función), nunca la app ni las políticas RLS.
--    No hace falta que un usuario logueado la pueda llamar directo.
revoke execute on function public.admin_guard() from authenticated;

-- Lo que queda abierto a propósito (anon y authenticated):
-- - Funciones del comprador sin cuenta que validan el token del comprador
--   (submit_offer, answer_counter, get_my_offers, place_order, get_my_orders,
--   cancel_my_order, choose_transfer, notify_transfer, submit_review, review_status,
--   submit_report) y las públicas de la tienda (seller_reviews, track_visit,
--   pricing_info, plan_price, submit_consumer_request).
-- - is_admin(): la usan las políticas RLS y solo responde por el usuario actual.
-- - is_demo_seller(): solo authenticated, la usan las políticas de storage.
-- - Tablas con RLS y sin políticas (offers, reviews, reports, mp_connections, etc.):
--   es a propósito, nadie las lee directo; se acceden solo por funciones del servidor.
