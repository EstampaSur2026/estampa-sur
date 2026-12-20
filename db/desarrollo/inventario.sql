-- Solo estampasur-ventas-dev. Las ventas manuales conservan producto_id nulo.
create table public.productos (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 nombre text not null check(length(btrim(nombre)) between 1 and 120),
 codigo text not null check(length(btrim(codigo)) between 1 and 40),
 costo integer not null check(costo>=0),
 precio integer not null check(precio>0),
 stock integer not null default 0 check(stock>=0),
 minimo integer not null default 0 check(minimo>=0),
 unique(usuario,id)
);
create unique index productos_codigo on public.productos(usuario,lower(btrim(codigo)));
alter table public.ventas add column producto_id uuid, add column costo_unitario integer,
 add foreign key(usuario,producto_id) references public.productos(usuario,id);
create index ventas_producto on public.ventas(usuario,producto_id);
grant insert(producto_id) on public.ventas to authenticated;
create table public.movimientos (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid(),
 producto_id uuid not null,
 fecha timestamptz not null default now(),
 unidades integer not null check(unidades<>0),
 motivo text not null check(length(btrim(motivo)) between 1 and 100),
 inicial boolean not null default false,
 venta_id uuid unique references public.ventas(id),
 foreign key(usuario,producto_id) references public.productos(usuario,id)
);
create index movimientos_producto on public.movimientos(usuario,producto_id,fecha desc);
alter table public.productos enable row level security;
alter table public.movimientos enable row level security;
revoke all on public.productos,public.movimientos from public,anon,authenticated;
grant select,insert(nombre,codigo,costo,precio,stock,minimo),update(nombre,codigo,costo,precio,minimo) on public.productos to authenticated;
grant select,insert(producto_id,unidades,motivo) on public.movimientos to authenticated;
create policy productos_propios on public.productos for all to authenticated using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));
create policy movimientos_propios on public.movimientos for all to authenticated using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));

create function privado.inventario() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.usuario is distinct from auth.uid() then raise exception 'Usuario inválido'; end if;
 if tg_table_name='productos' then
   if new.stock>0 then
     insert into public.movimientos(producto_id,unidades,motivo,inicial) values(new.id,new.stock,'Stock inicial',true);
   end if;
 elsif tg_table_name='ventas' then
   select nombre,costo into new.producto,new.costo_unitario from public.productos
     where usuario=new.usuario and id=new.producto_id for update;
   if not found then raise exception 'Producto no disponible'; end if;
 else
   update public.productos set stock=stock+new.unidades
     where id=new.producto_id and usuario=new.usuario and stock+new.unidades>=0;
   if not found then raise exception 'Stock insuficiente'; end if;
 end if;
 return new;
end $$;
create function privado.salida_venta() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.movimientos(producto_id,unidades,motivo,venta_id)
 values(new.producto_id,-new.cantidad,'Venta',new.id);
 return new;
end $$;
revoke all on function privado.inventario(),privado.salida_venta() from public,anon,authenticated;
create trigger inventario_inicial after insert on public.productos for each row execute function privado.inventario();
create trigger aplicar_movimiento before insert on public.movimientos for each row when (not new.inicial) execute function privado.inventario();
create trigger costo_venta before insert on public.ventas for each row when(new.producto_id is not null) execute function privado.inventario();
create trigger descontar_venta after insert on public.ventas for each row when(new.producto_id is not null) execute function privado.salida_venta();
notify pgrst,'reload schema';
