-- Lo cobrado con Mercado Pago este mes (ofertas + pedidos) y la comisión real retenida (fee_amount),
-- para la tarjeta «Comisión de este mes» del plan Gratis. Solo lo del vendedor logueado.
create or replace function public.mp_month_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  with desde as (select date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires' as t),
  pagos as (
    select paid_amount, fee_amount from public.offers, desde where seller_id = auth.uid() and payment_status = 'pagado' and paid_at >= desde.t
    union all
    select paid_amount, fee_amount from public.orders, desde where seller_id = auth.uid() and payment_status = 'pagado' and paid_at >= desde.t
  )
  select jsonb_build_object('collected', coalesce(round(sum(paid_amount)), 0), 'fee', coalesce(round(sum(fee_amount)), 0), 'count', count(*)) from pagos
$$;
revoke execute on function public.mp_month_summary() from public, anon;
grant execute on function public.mp_month_summary() to authenticated;
