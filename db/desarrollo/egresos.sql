-- Exclusivo para estampasur-ventas-dev
create table public.egresos (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 creado timestamptz not null default now(),
 fecha date not null,
 categoria text not null check(length(btrim(categoria)) between 1 and 50),
 concepto text not null check(length(btrim(concepto)) between 1 and 160),
 proveedor text check(length(proveedor)<=100),
 documento text check(length(documento)<=60),
 medio text not null check(medio in ('Efectivo','Transferencia','Tarjeta','Otro')),
 producto_id uuid,
 cantidad integer not null check(cantidad>0),
 unitario integer not null check(unitario>0),
 monto bigint generated always as (cantidad::bigint*unitario) stored,
 anulado boolean not null default false,
 check(cantidad::bigint*unitario<=9007199254740991),
 check((producto_id is null and cantidad=1 and categoria<>'Inventario') or
       (producto_id is not null and categoria='Inventario')),
 foreign key(usuario,producto_id) references public.productos(usuario,id)
);
create index egresos_fecha on public.egresos(usuario,fecha desc,creado desc);
create index egresos_producto on public.egresos(usuario,producto_id);
alter table public.egresos enable row level security;
revoke all on public.egresos from public,anon,authenticated;
grant select,insert(id,fecha,categoria,concepto,proveedor,documento,medio,producto_id,cantidad,unitario),update(anulado) on public.egresos to authenticated;
create policy egresos_propios on public.egresos for all to authenticated
 using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));
create function privado.movimiento_compra() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.usuario is distinct from auth.uid() then raise exception 'Usuario inválido'; end if;
 if tg_op='UPDATE' and (old.anulado or not new.anulado) then raise exception 'Anulación inválida'; end if;
 if new.producto_id is not null then
   insert into public.movimientos(producto_id,unidades,motivo)
   values(new.producto_id,case when new.anulado then -new.cantidad else new.cantidad end,
          (case when new.anulado then 'Anulación de compra ' else 'Compra ' end)||new.id::text);
 end if;
 return new;
end $$;
revoke all on function privado.movimiento_compra() from public,anon,authenticated;
create trigger movimiento_compra after insert or update of anulado on public.egresos for each row execute function privado.movimiento_compra();
notify pgrst,'reload schema';
