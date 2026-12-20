-- Solo estampasur-ventas-dev. Un encargo por venta, sin modificar inventario ni pagos.
create table public.pedidos (
 venta_id uuid primary key references public.ventas(id),
 usuario uuid not null default auth.uid() references auth.users(id),
 entrega date not null,
 detalle text not null check(length(btrim(detalle)) between 1 and 1000),
 estado text not null default 'Recibido' check (estado in
 ('Recibido','En diseño','Por aprobar','En producción','Listo','Entregado','Cancelado')),
 version integer not null default 1,
 historial jsonb not null default '[]'
);
create index pedidos_usuario_entrega on public.pedidos(usuario,entrega);
alter table public.pedidos enable row level security;
revoke all on public.pedidos from public,anon,authenticated;
grant select,insert(venta_id,entrega,detalle),update(entrega,detalle,estado) on public.pedidos to authenticated;
create policy pedidos_propios on public.pedidos for all to authenticated
 using (usuario=(select auth.uid()))
 with check (usuario=(select auth.uid()) and exists (
 select 1 from public.ventas v where v.id=venta_id and v.usuario=(select auth.uid())));
create function privado.seguir_pedido() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if old.estado in ('Entregado','Cancelado') then raise exception 'Pedido cerrado'; end if;
   new.version:=old.version+1;
 end if;
 if tg_op='INSERT' or new.estado is distinct from old.estado then
   new.historial:=new.historial || jsonb_build_array(jsonb_build_object('estado',new.estado,'fecha',now()));
 end if;
 return new;
end $$;
revoke all on function privado.seguir_pedido() from public,anon,authenticated;
create trigger seguir_pedido before insert or update on public.pedidos for each row execute function privado.seguir_pedido();
notify pgrst,'reload schema';
