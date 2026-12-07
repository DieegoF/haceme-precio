-- =====================================================================
-- Modo tienda · Videos de la tienda (reels de Instagram y videos de TikTok)
-- - El dueño pega el link de su red. No guardamos el video: solo qué video es (red + id).
-- - Se ven abajo de los productos, en una fila que se desliza; se reproducen con el embed oficial.
-- - Hasta 12 por tienda. Cada uno puede apuntar a un producto de la misma tienda.
-- =====================================================================
create table public.store_reels (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  platform text not null check (platform in ('tiktok', 'instagram')),
  video_id text not null,
  kind text not null default 'reel' check (kind in ('reel', 'p', 'tv', 'video')),
  url text not null check (char_length(url) <= 300 and url ~ '^https://(www\.)?(tiktok|instagram)\.com/'),
  title text check (char_length(title) <= 100),
  product_id uuid references public.products (id) on delete set null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint store_reels_id_ok check (
    (platform = 'tiktok' and video_id ~ '^[0-9]{8,25}$') or
    (platform = 'instagram' and video_id ~ '^[A-Za-z0-9_-]{5,40}$')
  ),
  unique (seller_id, platform, video_id)
);
create index store_reels_seller_idx on public.store_reels (seller_id, position);

alter table public.store_reels enable row level security;

-- Cualquiera los ve (igual que la tienda); el frontend los muestra solo en tiendas activas.
create policy "videos visibles" on public.store_reels for select using (true);
-- El dueño maneja los suyos, y solo con el plan Tienda.
create policy "cargar mis videos" on public.store_reels for insert to authenticated
  with check (seller_id = (select auth.uid()) and exists (select 1 from public.sellers s where s.id = seller_id and s.is_store));
create policy "editar mis videos" on public.store_reels for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()) and exists (select 1 from public.sellers s where s.id = seller_id and s.is_store));
create policy "borrar mis videos" on public.store_reels for delete to authenticated
  using (seller_id = (select auth.uid()));

revoke all on public.store_reels from anon, authenticated;
grant select on public.store_reels to anon, authenticated;
grant insert (seller_id, platform, video_id, kind, url, title, product_id, position) on public.store_reels to authenticated;
grant update (title, product_id, position) on public.store_reels to authenticated;
grant delete on public.store_reels to authenticated;

-- Tope de 12 por tienda y el producto vinculado tiene que ser de la misma tienda.
create or replace function public.store_reels_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.store_reels r where r.seller_id = new.seller_id) >= 12 then
    raise exception 'REELS_MAX: Llegaste al máximo de 12 videos.';
  end if;
  if new.product_id is not null and not exists (
    select 1 from public.products p where p.id = new.product_id and p.seller_id = new.seller_id
  ) then
    raise exception 'REELS_PRODUCT: El producto no es de tu tienda.';
  end if;
  return new;
end $$;
revoke execute on function public.store_reels_check() from public, anon, authenticated;
create trigger store_reels_check before insert or update on public.store_reels for each row execute function public.store_reels_check();

-- La demo pública no carga ni cambia videos (mismo bloqueo que la tienda).
create trigger store_reels_demo_guard before insert or update or delete on public.store_reels for each row execute function public.demo_guard();
