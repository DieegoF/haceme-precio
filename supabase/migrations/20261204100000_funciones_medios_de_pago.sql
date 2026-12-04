-- Tanda de diciembre (features 5, 8, 9 y 12):
--   5  · medio de pago de cada pedido (orders.payment_method) y ventas por medio de pago
--   8  · panel de funciones (sellers.features); el servidor respeta «Recibir ofertas», la promo y «Llevá más»
--   9  · descuento por cantidad (products.qty_tiers), calculado en el servidor al hacer el pedido
--   12 · transferencia al alias del vendedor (tabla privada store_transfer + stores.accepts_transfer)
-- Regla que no cambia: nada pasa a «pagado» a mano. Transferencia y efectivo solo registran el medio.

-- ========== 8 · Funciones ==========
-- Claves con false = apagado. Lo que no está = prendido (valores por defecto en src/lib/features.js).
alter table public.sellers add column if not exists features jsonb not null default '{}'::jsonb;
alter table public.sellers add constraint sellers_features_obj check (jsonb_typeof(features) = 'object');
grant select (features) on public.sellers to anon, authenticated;
grant update (features) on public.sellers to authenticated;

create or replace function public.feature_on(p_seller uuid, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (s.features ->> p_key) is distinct from 'false' from public.sellers s where s.id = p_seller), true)
$$;
revoke execute on function public.feature_on(uuid, text) from public, anon, authenticated;

-- ========== 5 · Medio de pago ==========
alter table public.orders add column if not exists payment_method text
  check (payment_method in ('mercadopago', 'efectivo', 'transferencia'));
update public.orders set payment_method = 'mercadopago' where payment_status = 'pagado' and mp_order_id is not null and payment_method is null;

-- ========== 12 · Transferencia ==========
-- Alias y titular en tabla aparte: el titular es un nombre real y no tiene que salir en la vidriera pública.
create table if not exists public.store_transfer (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  alias text not null check (char_length(alias) between 6 and 40),
  holder text not null check (char_length(holder) between 2 and 60),
  updated_at timestamptz not null default now()
);
alter table public.store_transfer enable row level security;
create policy store_transfer_own on public.store_transfer for all to authenticated
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
revoke all on public.store_transfer from anon;
grant select, insert, update, delete on public.store_transfer to authenticated;

alter table public.stores add column if not exists accepts_transfer boolean not null default false;
revoke insert (accepts_transfer), update (accepts_transfer) on public.stores from authenticated, anon;

create or replace function public.sync_accepts_transfer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.stores set accepts_transfer = (tg_op <> 'DELETE')
   where seller_id = coalesce(new.seller_id, old.seller_id);
  return null;
end $$;
drop trigger if exists store_transfer_sync on public.store_transfer;
create trigger store_transfer_sync after insert or update or delete on public.store_transfer
  for each row execute function public.sync_accepts_transfer();

alter table public.orders add column if not exists transfer_notified_at timestamptz;
alter table public.orders drop constraint if exists orders_pay_mode_check;
alter table public.orders add constraint orders_pay_mode_check check (pay_mode in ('acordar', 'mp', 'transferencia'));

-- ========== 9 · Llevá más, pagá menos ==========
-- [{"q":2,"pct":10},{"q":3,"pct":15}] · q entre 2 y 10, pct entre 1 y 50, «best» marca la opción «Conviene».
alter table public.products add column if not exists qty_tiers jsonb;
grant select (qty_tiers) on public.products to anon, authenticated;

create or replace function public.set_qty_tiers(p_product uuid, p_tiers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t jsonb; clean jsonb := '[]'::jsonb; q int; pct int;
begin
  if uid is null then raise exception 'Necesitás iniciar sesión'; end if;
  if not exists (select 1 from public.products where id = p_product and seller_id = uid) then raise exception 'NO_ENCONTRADO'; end if;
  if p_tiers is not null and jsonb_typeof(p_tiers) = 'array' then
    if jsonb_array_length(p_tiers) > 3 then raise exception 'PACKS: Hasta 3 opciones.'; end if;
    for t in select value from jsonb_array_elements(p_tiers) loop
      q := (t ->> 'q')::int; pct := (t ->> 'pct')::int;
      if q is null or q < 2 or q > 10 or pct is null or pct < 1 or pct > 50 then
        raise exception 'PACKS: Cantidad entre 2 y 10 y descuento entre 1%% y 50%%.';
      end if;
      clean := clean || jsonb_build_object('q', q, 'pct', pct, 'best', coalesce((t ->> 'best')::boolean, false));
    end loop;
  end if;
  update public.products set qty_tiers = nullif(clean, '[]'::jsonb) where id = p_product;
end $$;
revoke execute on function public.set_qty_tiers(uuid, jsonb) from public, anon;
grant execute on function public.set_qty_tiers(uuid, jsonb) to authenticated;

-- Mayor descuento entre promo y pack (no se suman). La liquidación mantiene su precio de remate.
create or replace function public.place_order(p_seller uuid, p_token uuid, p_name text, p_contact text, p_delivery text, p_address text, p_note text, p_items jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_contact text := regexp_replace(coalesce(p_contact, ''), '[^0-9]', '', 'g');
  v_address text := nullif(btrim(coalesce(p_address, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_is_store boolean; v_acc public.account_status; v_store public.stores;
  it jsonb; v_p record; v_qty integer; v_color text; v_size text;
  v_sub integer := 0; v_lines jsonb := '[]'::jsonb; v_oid uuid; v_code text;
  v_pct integer; v_scope text; v_unit integer; v_free boolean;
  v_packs boolean; v_pqty integer; v_tier integer; v_off integer;
begin
  perform public.expire_orders();
  if p_token is null then raise exception 'DATOS'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 40 then raise exception 'FALTA_NOMBRE'; end if;
  if v_contact !~ '^[0-9]{8,15}$' then raise exception 'FALTA_CONTACTO'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then raise exception 'CARRITO_VACIO'; end if;
  if jsonb_array_length(p_items) > 20 then raise exception 'CARRITO_GRANDE'; end if;

  select s.is_store, a.status into v_is_store, v_acc
    from public.sellers s join public.seller_accounts a on a.seller_id = s.id where s.id = p_seller;
  if not coalesce(v_is_store, false) then raise exception 'NO_TIENDA'; end if;
  if v_acc not in ('prueba', 'activa', 'gracia') then raise exception 'NO_DISPONIBLE'; end if;
  select * into v_store from public.stores where seller_id = p_seller and ready;
  if not found then raise exception 'NO_TIENDA'; end if;
  if v_store.promo is not null and (v_store.promo ->> 'ends_at')::timestamptz > now() and public.feature_on(p_seller, 'promo') then
    v_pct := nullif(v_store.promo ->> 'pct', '')::integer;
    v_scope := coalesce(nullif(v_store.promo ->> 'scope', ''), 'Todo');
  end if;
  v_packs := public.feature_on(p_seller, 'qty_discount');

  if p_delivery = 'retiro' and not v_store.pickup then raise exception 'ENTREGA'; end if;
  if p_delivery = 'envio' and not v_store.shipping_enabled then raise exception 'ENTREGA'; end if;
  if p_delivery not in ('retiro', 'envio') then raise exception 'ENTREGA'; end if;
  if p_delivery = 'envio' and char_length(coalesce(v_address, '')) < 6 then raise exception 'FALTA_DIRECCION'; end if;

  if (select count(*) from public.orders where buyer_token = p_token and seller_id = p_seller and status = 'reservado') >= 3 then
    raise exception 'MUCHOS_PEDIDOS';
  end if;

  for it in select value from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::integer;
    v_color := coalesce(it ->> 'color', ''); v_size := coalesce(it ->> 'size', '');
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'CANTIDAD'; end if;
    select id, title, list_price, photos, color_photos, status, mode, moderation, collection, liquidation, qty_tiers into v_p
      from public.products where id = (it ->> 'product_id')::uuid and seller_id = p_seller;
    if not found then raise exception 'NO_DISPONIBLE: un producto'; end if;
    if v_p.status <> 'activa' or v_p.moderation <> 'ok' or v_p.mode <> 'fijo' then
      raise exception 'NO_DISPONIBLE: %', v_p.title;
    end if;
    if not public.move_stock(v_p.id, v_color, v_size, -v_qty) then
      raise exception 'SIN_STOCK: %', v_p.title || case when v_color <> '' or v_size <> '' then ' (' || btrim(v_color || ' ' || v_size) || ')' else '' end;
    end if;
    v_off := 0;
    if not v_p.liquidation then
      if v_pct is not null and (lower(v_scope) = 'todo' or public.norm_text(v_scope) = public.norm_text(v_p.collection)) then v_off := v_pct; end if;
      if v_packs and v_p.qty_tiers is not null then
        -- El pack cuenta todas las unidades del mismo producto en el pedido (aunque sean de distinto color o talle).
        select coalesce(sum((x ->> 'qty')::int), 0) into v_pqty from jsonb_array_elements(p_items) x where (x ->> 'product_id')::uuid = v_p.id;
        select coalesce(max((t ->> 'pct')::int), 0) into v_tier from jsonb_array_elements(v_p.qty_tiers) t where (t ->> 'q')::int <= v_pqty;
        v_off := greatest(v_off, v_tier);
      end if;
    end if;
    v_unit := case when v_off > 0 then round(v_p.list_price * (100 - v_off) / 100.0)::integer else v_p.list_price end;
    v_sub := v_sub + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object('product_id', v_p.id, 'title', v_p.title,
      'photo', coalesce(v_p.color_photos -> v_color ->> 0, v_p.photos[1]),
      'color', v_color, 'size', v_size, 'qty', v_qty, 'unit_price', v_unit);
  end loop;

  loop
    v_code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when char_length(v_code) = 6 and not exists (select 1 from public.orders where code = v_code);
  end loop;

  v_free := p_delivery = 'envio' and v_store.free_ship_from is not null and v_sub >= v_store.free_ship_from;
  insert into public.orders (code, seller_id, buyer_token, buyer_name, buyer_contact, delivery, address, note,
    subtotal, shipping, total, free_shipping, expires_at)
  values (v_code, p_seller, p_token, v_name, v_contact, p_delivery, case when p_delivery = 'envio' then v_address end, v_note,
    v_sub, 0, v_sub, v_free, now() + interval '24 hours')
  returning id into v_oid;

  insert into public.order_items (order_id, product_id, title, photo, color, size, qty, unit_price)
  select v_oid, (l ->> 'product_id')::uuid, l ->> 'title', l ->> 'photo', l ->> 'color', l ->> 'size',
         (l ->> 'qty')::integer, (l ->> 'unit_price')::integer
  from jsonb_array_elements(v_lines) l;

  return public.order_public(v_oid);
end $function$;

-- Datos públicos del pedido: suma el medio de pago y, solo si eligió transferencia, alias y titular.
create or replace function public.order_public(p_order uuid)
 returns jsonb language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object(
    'id', o.id, 'code', o.code, 'status', o.status, 'payment_status', o.payment_status, 'pay_mode', o.pay_mode,
    'payment_method', o.payment_method, 'transfer_notified_at', o.transfer_notified_at,
    'delivery', o.delivery, 'address', o.address, 'note', o.note,
    'subtotal', o.subtotal, 'shipping', o.shipping, 'total', o.total, 'free_shipping', o.free_shipping,
    'buyer_name', o.buyer_name, 'cancelled_by', o.cancelled_by,
    'expires_at', o.expires_at, 'created_at', o.created_at, 'paid_at', o.paid_at,
    'seller', jsonb_build_object('name', s.name, 'slug', s.slug, 'whatsapp', st.whatsapp, 'logo_url', st.logo_url,
      'color', st.color, 'address', st.address, 'hours', st.hours, 'shipping_note', st.shipping_note,
      'accepts_transfer', coalesce(st.accepts_transfer, false)),
    'transfer', case when o.pay_mode = 'transferencia' then (select jsonb_build_object('alias', t.alias, 'holder', t.holder)
      from public.store_transfer t where t.seller_id = o.seller_id) end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('title', i.title, 'photo', i.photo, 'color', i.color,
      'size', i.size, 'qty', i.qty, 'unit_price', i.unit_price) order by i.title) from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.sellers s on s.id = o.seller_id left join public.stores st on st.seller_id = o.seller_id
  where o.id = p_order
$function$;

-- El comprador elige pagar por transferencia (en vez de Mercado Pago). Vuelve a tener 24 h de reserva.
create or replace function public.choose_transfer(p_order uuid, p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.orders;
begin
  perform public.expire_orders();
  select * into v from public.orders where id = p_order and buyer_token = p_token for update;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if v.status <> 'reservado' or v.payment_status = 'pagado' then raise exception 'YA_NO_VALE'; end if;
  if not exists (select 1 from public.store_transfer where seller_id = v.seller_id) then raise exception 'SIN_TRANSFERENCIA'; end if;
  update public.orders set pay_mode = 'transferencia', expires_at = greatest(expires_at, created_at + interval '24 hours')
   where id = p_order;
  return public.order_public(p_order);
end $$;

-- «Ya transferí»: solo avisa. El vendedor confirma que le llegó desde su panel.
create or replace function public.notify_transfer(p_order uuid, p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set transfer_notified_at = coalesce(transfer_notified_at, now())
   where id = p_order and buyer_token = p_token and pay_mode = 'transferencia' and status = 'reservado';
  if not found then raise exception 'YA_NO_VALE'; end if;
  return public.order_public(p_order);
end $$;

revoke execute on function public.choose_transfer(uuid, uuid), public.notify_transfer(uuid, uuid) from public;
grant execute on function public.choose_transfer(uuid, uuid), public.notify_transfer(uuid, uuid) to anon, authenticated;

-- Webhook de MP: además de marcar pagado, registra el medio.
create or replace function public.mark_order_paid(p_order uuid, p_mp_order text, p_amount numeric)
 returns text language plpgsql security definer set search_path = '' as $function$
declare v public.orders; it record; ok boolean := true;
begin
  select * into v from public.orders where id = p_order for update;
  if not found then return 'NO_ENCONTRADO'; end if;
  if v.mp_order_id is distinct from p_mp_order then return 'OTRA_ORDER'; end if;
  if v.payment_status = 'pagado' then return 'YA_PAGADO'; end if;
  if p_amount < v.total then return 'MONTO_INSUFICIENTE'; end if;
  if v.status in ('vencido', 'cancelado') then
    for it in select product_id, color, size, qty from public.order_items where order_id = p_order and product_id is not null loop
      if not public.move_stock(it.product_id, it.color, it.size, -it.qty) then ok := false; end if;
    end loop;
    if not ok then
      perform public.release_order_stock(p_order);
      update public.orders set payment_status = 'pagado', paid_at = now(), paid_amount = p_amount, payment_method = 'mercadopago' where id = p_order;
      return 'PAGADO_SIN_STOCK';
    end if;
  end if;
  update public.orders set payment_status = 'pagado', paid_at = now(), paid_amount = p_amount, payment_method = 'mercadopago',
    status = case when status in ('reservado', 'vencido', 'cancelado') then 'confirmado' else status end,
    cancelled_by = case when status in ('vencido', 'cancelado') then null else cancelled_by end,
    decided_at = now()
  where id = p_order;
  return 'PAGADO';
end $function$;

-- Acciones del vendedor: al confirmar o entregar puede anotar cómo le pagaron (efectivo o transferencia).
-- «recibido» = le llegó la transferencia: confirma el pedido y anota el medio. No toca payment_status.
drop function if exists public.seller_order_action(uuid, text);
create or replace function public.seller_order_action(p_order uuid, p_action text, p_method text default null)
 returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v public.orders; uid uuid := auth.uid();
  m text := case when p_method in ('efectivo', 'transferencia') then p_method end;
begin
  if uid is null then raise exception 'Necesitás iniciar sesión'; end if;
  perform public.expire_orders();
  select * into v from public.orders where id = p_order and seller_id = uid for update;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if v.payment_status = 'pagado' then m := null; end if; -- lo pagado por MP ya tiene su medio
  if p_action = 'confirmar' and v.status = 'reservado' then
    update public.orders set status = 'confirmado', decided_at = now(), payment_method = coalesce(m, payment_method) where id = p_order;
  elsif p_action = 'recibido' and v.status in ('reservado', 'confirmado') and v.pay_mode = 'transferencia' and v.payment_status <> 'pagado' then
    update public.orders set status = 'confirmado', decided_at = now(), payment_method = 'transferencia' where id = p_order;
  elsif p_action = 'entregado' and v.status in ('reservado', 'confirmado') then
    update public.orders set status = 'entregado', decided_at = now(), payment_method = coalesce(m, payment_method) where id = p_order;
  elsif p_action = 'cancelar' and v.status in ('reservado', 'confirmado') then
    update public.orders set status = 'cancelado', cancelled_by = 'vendedor', decided_at = now() where id = p_order;
    perform public.release_order_stock(p_order);
  else
    raise exception 'YA_NO_VALE';
  end if;
  return jsonb_build_object('id', p_order, 'status', (select status from public.orders where id = p_order));
end $function$;
revoke execute on function public.seller_order_action(uuid, text, text) from public, anon;
grant execute on function public.seller_order_action(uuid, text, text) to authenticated;

-- Ventas por medio de pago: los últimos 6 meses (hora de Argentina), solo pedidos confirmados o entregados.
create or replace function public.sales_by_method() returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select generate_series(date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') - interval '5 months',
                           date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires'), interval '1 month') as month
  ), o as (
    select date_trunc('month', created_at at time zone 'America/Argentina/Buenos_Aires') as month, total,
           coalesce(payment_method, 'sin_dato') as method
      from public.orders
     where seller_id = auth.uid() and status in ('confirmado', 'entregado')
       and created_at >= now() - interval '7 months'
  )
  select coalesce(jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'),
    'mercadopago', coalesce((select sum(total) from o where o.month = m.month and method = 'mercadopago'), 0),
    'efectivo', coalesce((select sum(total) from o where o.month = m.month and method = 'efectivo'), 0),
    'transferencia', coalesce((select sum(total) from o where o.month = m.month and method = 'transferencia'), 0),
    'sin_dato', coalesce((select sum(total) from o where o.month = m.month and method = 'sin_dato'), 0)) order by m.month), '[]'::jsonb)
  from m
$$;
revoke execute on function public.sales_by_method() from public, anon;
grant execute on function public.sales_by_method() to authenticated;

-- «Recibir ofertas» apagado: no entran ofertas nuevas (las abiertas siguen hasta que venzan).
create or replace function public.submit_offer(p_product uuid, p_token uuid, p_name text, p_contact text, p_amount integer)
 returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  max_intentos constant integer := 3;
  v_seller uuid; v_list integer; v_status public.product_status; v_mode public.sale_mode; v_mod text; v_acc public.account_status;
  v_floor integer; v_pct integer; v_used integer; v_active integer; v_recent integer;
  v_st public.offer_status; v_sug integer; v_exp timestamptz; v_close timestamptz; v_reason text; o public.offers;
begin
  p_name := left(btrim(coalesce(p_name, '')), 40);
  p_contact := regexp_replace(coalesce(p_contact, ''), '\D', '', 'g');
  if p_token is null then raise exception 'SIN_TOKEN'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'OFERTA_INVALIDA'; end if;
  if char_length(p_name) < 2 then raise exception 'FALTA_NOMBRE'; end if;
  if char_length(p_contact) not between 8 and 15 then raise exception 'FALTA_CONTACTO'; end if;

  perform public.expire_offers();

  select p.seller_id, p.list_price, p.status, p.mode, p.moderation, a.status
    into v_seller, v_list, v_status, v_mode, v_mod, v_acc
  from public.products p join public.seller_accounts a on a.seller_id = p.seller_id
  where p.id = p_product for update of p;
  if not found or v_status <> 'activa' or v_mod <> 'ok' or v_acc not in ('prueba', 'activa', 'gracia') then raise exception 'NO_DISPONIBLE'; end if;
  if v_mode <> 'oferta' then raise exception 'PRECIO_FIJO'; end if;
  if not public.feature_on(v_seller, 'offers') then raise exception 'SIN_OFERTAS'; end if;

  select count(*) into v_recent from public.offers where buyer_token = p_token and created_at > now() - interval '1 hour';
  if v_recent >= 20 then raise exception 'DEMASIADAS'; end if;
  select count(*), count(*) filter (where status in ('pendiente', 'contraoferta', 'aceptada'))
    into v_used, v_active from public.offers where product_id = p_product and buyer_token = p_token;
  if v_active > 0 then raise exception 'YA_TENES_UNA'; end if;
  if v_used >= max_intentos then raise exception 'SIN_INTENTOS'; end if;
  if exists (select 1 from public.offers where product_id = p_product and status = 'aceptada') then raise exception 'TRATO_EN_CURSO'; end if;

  if p_amount > v_list then p_amount := v_list; end if;
  select r.floor_price, r.auto_accept_pct into v_floor, v_pct from public.product_rules r where r.product_id = p_product;

  if v_pct is not null and p_amount >= ceil(v_list * v_pct / 100.0) then
    v_st := 'aceptada'; v_close := now() + interval '12 hours'; v_reason := 'auto';
  elsif v_floor is not null and p_amount < v_floor then
    v_st := 'rechazada_auto'; v_reason := 'bajo_minimo';
    v_sug := least(v_list, (ceil(v_floor * 1.03 / 1000.0) * 1000)::integer);
  else
    v_st := 'pendiente'; v_exp := now() + interval '12 hours';
  end if;

  insert into public.offers (product_id, seller_id, buyer_token, buyer_name, buyer_contact, amount, attempt, status, reason,
    suggested_amount, expires_at, close_by, decided_at)
  values (p_product, v_seller, p_token, p_name, p_contact, p_amount, v_used + 1, v_st, v_reason, v_sug, v_exp, v_close,
    case when v_st <> 'pendiente' then now() end)
  returning * into o;
  return public.offer_public(o) || jsonb_build_object('attempts_left', max_intentos - o.attempt);
end $function$;
