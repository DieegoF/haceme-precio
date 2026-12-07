-- Demo pública: un reel de muestra en «Tienda Demo» (/tienda-demo).
-- Corre sin usuario, así que el bloqueo de la demo no lo frena. El reseteo nocturno no toca los videos.
insert into public.store_reels (seller_id, platform, video_id, kind, url, title, position)
select s.id, 'instagram', 'Dgpc0eBNM5t', 'reel', 'https://www.instagram.com/reel/Dgpc0eBNM5t/', null, 0
from public.sellers s
where s.slug = 'tienda-demo' and s.is_demo
on conflict (seller_id, platform, video_id) do nothing;
