-- Solo estampasur-ventas-dev
alter table public.ventas add column medio_pago text check(medio_pago in ('Efectivo','Transferencia','Tarjeta','Otro'));
alter table public.pagos add column medio text check(medio in ('Efectivo','Transferencia','Tarjeta','Otro'));
grant insert(medio_pago),update(medio_pago) on public.ventas to authenticated;
grant update(medio) on public.pagos to authenticated;
create policy clasificar_pago on public.pagos for update to authenticated
 using(medio is null and exists(select 1 from public.ventas v where v.id=venta and v.usuario=(select auth.uid())))
 with check(medio is not null and exists(select 1 from public.ventas v where v.id=venta and v.usuario=(select auth.uid())));
create or replace function privado.registrar_pago() returns trigger language plpgsql security definer set search_path='' as $$
declare importe bigint := new.pagado;
begin
 if tg_op='UPDATE' then
   importe:=new.pagado-old.pagado;
   if importe<=0 then raise exception 'El abono debe ser positivo'; end if;
 end if;
 if importe>0 then insert into public.pagos(venta,monto,medio) values(new.id,importe,new.medio_pago); end if;
 return new;
end $$;

create function public.resumen_caja(dia date) returns jsonb language sql stable security invoker set search_path='' as $$
 with movimientos as (
 select p.medio,p.monto ingreso,0::bigint egreso from public.pagos p
 where p.fecha >= (dia::timestamp at time zone 'America/Santiago')
 and p.fecha < ((dia+1)::timestamp at time zone 'America/Santiago')
 union all select e.medio,0,e.monto from public.egresos e where e.fecha=dia and not e.anulado
 ), totales as (
 select coalesce(medio,'Pendiente') medio,sum(ingreso) ingresos,sum(egreso) egresos from movimientos group by medio
 )
 select coalesce(jsonb_object_agg(medio,jsonb_build_object('ingresos',ingresos,'egresos',egresos)),'{}'::jsonb) from totales
$$;
revoke all on function public.resumen_caja(date) from public,anon;
grant execute on function public.resumen_caja(date) to authenticated;

create table public.cierres (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 dia date not null check(dia<=(now() at time zone 'America/Santiago')::date),
 creado timestamptz not null default clock_timestamp(),
 fondo bigint not null check(fondo between 0 and 9007199254740991),
 contado bigint not null check(contado between 0 and 9007199254740991),
 nota text not null check(length(nota)<=500),
 resumen jsonb not null,
 esperado bigint generated always as (fondo+coalesce((resumen#>>'{Efectivo,ingresos}')::bigint,0)-coalesce((resumen#>>'{Efectivo,egresos}')::bigint,0)) stored
);
create index cierres_dia on public.cierres(usuario,dia desc,creado desc);
alter table public.cierres enable row level security;
revoke all on public.cierres from public,anon,authenticated;
grant select,insert(dia,fondo,contado,nota,resumen) on public.cierres to authenticated;
create policy cierres_propios on public.cierres for select to authenticated using(usuario=(select auth.uid()));
create policy guardar_cierre on public.cierres for insert to authenticated
 with check(usuario=(select auth.uid()) and not (resumen ? 'Pendiente') and resumen=public.resumen_caja(dia));
notify pgrst,'reload schema';
