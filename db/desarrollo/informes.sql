-- Solo estampasur-ventas-dev. Consulta de lectura sujeta a las políticas de cada tabla.
create function public.informe_ventas(desde date, hasta date) returns jsonb
language sql stable security invoker set search_path='' as $$
with limites as (
 select desde::timestamp at time zone 'America/Santiago' inicio,
 (hasta+1)::timestamp at time zone 'America/Santiago' fin
), v as (
 select v.*, (fecha at time zone 'America/Santiago')::date dia,
 cantidad*precio importe, cantidad::bigint*costo_unitario costo
 from public.ventas v, limites where fecha>=inicio and fecha<fin
), p as (
 select (fecha at time zone 'America/Santiago')::date dia,coalesce(medio,'Sin clasificar') medio,monto
 from public.pagos,limites where fecha>=inicio and fecha<fin
), e as (
 select fecha dia,categoria,monto,producto_id from public.egresos
 where fecha between desde and hasta and not anulado
), diario as (
 select dia,sum(ventas) ventas,sum(cobros) cobros,sum(egresos) egresos from (
 select dia,importe ventas,0 cobros,0 egresos from v
 union all select dia,0,monto,0 from p
 union all select dia,0,0,monto from e
 ) movimientos group by dia
), productos as (
 select coalesce(pr.codigo||' · '||pr.nombre,v.producto) nombre,
 sum(v.cantidad) unidades,sum(v.importe) monto
 from v left join public.productos pr on pr.id=v.producto_id
 group by v.producto_id,1 order by unidades desc,monto desc,nombre limit 5
), clientes as (
 select coalesce(c.nombre,v.cliente) nombre,sum(v.importe) monto,count(*) operaciones
 from v left join public.clientes c on c.id=v.cliente_id
 where coalesce(c.nombre,v.cliente) is not null
 group by v.cliente_id,1 order by monto desc,nombre limit 5
)
select jsonb_build_object(
 'ventas',coalesce(sum(importe),0),'operaciones',count(*),'unidades',coalesce(sum(cantidad),0),
 'saldo',coalesce(sum(importe-pagado),0),'costo',coalesce(sum(costo),0),
 'sin_costo',count(*) filter(where costo is null),
 'cobros',coalesce((select sum(monto) from p),0),
 'gastos',coalesce((select sum(monto) from e where producto_id is null),0),
 'compras',coalesce((select sum(monto) from e where producto_id is not null),0),
 'diario',coalesce((select jsonb_agg(diario order by dia desc) from diario),'[]'),
 'productos',coalesce((select jsonb_agg(productos order by unidades desc,monto desc,nombre) from productos),'[]'),
 'clientes',coalesce((select jsonb_agg(clientes order by monto desc,nombre) from clientes),'[]'),
 'medios',coalesce((select jsonb_object_agg(medio,total) from (select medio,sum(monto) total from p group by medio) a),'{}'),
 'categorias',coalesce((select jsonb_object_agg(categoria,total) from (select categoria,sum(monto) total from e group by categoria) a),'{}'),
 'pedidos',coalesce((select jsonb_object_agg(estado,n) from (select estado,count(*) n from public.pedidos where entrega between desde and hasta group by estado) a),'{}'),
 'cierres',(select count(*) from public.cierres where dia between desde and hasta)
) from v
$$;
revoke all on function public.informe_ventas(date,date) from public,anon;
grant execute on function public.informe_ventas(date,date) to authenticated;
notify pgrst,'reload schema';
