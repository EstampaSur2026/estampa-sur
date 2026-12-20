
create table public.es_ventas (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 fecha timestamptz not null default now(),
 producto text not null check (length(btrim(producto)) between 1 and 120),
 cliente text check (length(cliente)<=100),
 cantidad integer not null check (cantidad>0),
 precio bigint not null check (precio>0 and precio*cantidad<=9007199254740991),
 pagado bigint not null default 0 check (pagado between 0 and precio*cantidad)
);
create index es_ventas_usuario_fecha on public.es_ventas(usuario,fecha desc);
create table public.es_pagos (
 id uuid primary key default gen_random_uuid(),
 venta uuid not null references public.es_ventas(id),
 fecha timestamptz not null default now(),
 monto bigint not null check (monto>0)
);
create index es_pagos_venta on public.es_pagos(venta);
alter table public.es_ventas enable row level security;
alter table public.es_pagos enable row level security;
revoke all on public.es_ventas,public.es_pagos from public,anon,authenticated;
grant select on public.es_ventas,public.es_pagos to authenticated;
grant insert (producto,cliente,cantidad,precio,pagado),update(pagado) on public.es_ventas to authenticated;
create policy propias on public.es_ventas for all to authenticated using (usuario=(select auth.uid())) with check (usuario=(select auth.uid()));
create policy ver_pagos on public.es_pagos for select to authenticated using (exists(select 1 from public.es_ventas v where v.id=venta and v.usuario=(select auth.uid())));
create schema if not exists privado;
create function privado.registrar_pago() returns trigger language plpgsql security definer set search_path='' as $$
declare importe bigint := new.pagado;
begin
 if tg_op='UPDATE' then
   importe := new.pagado-old.pagado;
   if importe<=0 then raise exception 'El abono debe ser positivo'; end if;
 end if;
 if importe>0 then insert into public.es_pagos(venta,monto) values(new.id,importe); end if;
 return new;
end $$;
revoke all on function privado.registrar_pago() from public,anon,authenticated;
create trigger registrar_pago after insert or update of pagado on public.es_ventas for each row execute function privado.registrar_pago();


create table public.es_clientes (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 nombre text not null check (length(btrim(nombre)) between 1 and 100),
 telefono text check (length(telefono)<=30),
 correo text check (length(correo)<=254),
 unique (usuario,id)
);
create index es_clientes_por_nombre on public.es_clientes(usuario,nombre);
alter table public.es_clientes enable row level security;
revoke all on public.es_clientes from public,anon,authenticated;
grant select,insert(nombre,telefono,correo),update(nombre,telefono,correo) on public.es_clientes to authenticated;
create policy clientes_propios on public.es_clientes for all to authenticated
 using (usuario=(select auth.uid())) with check (usuario=(select auth.uid()));
alter table public.es_ventas add column cliente_id uuid,
 add constraint ventas_cliente_fk foreign key (usuario,cliente_id) references public.es_clientes(usuario,id);
create index es_ventas_cliente on public.es_ventas(usuario,cliente_id);
grant insert(cliente_id) on public.es_ventas to authenticated;
notify pgrst,'reload schema';


create table public.es_productos (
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
create unique index es_productos_codigo on public.es_productos(usuario,lower(btrim(codigo)));
alter table public.es_ventas add column producto_id uuid, add column costo_unitario integer,
 add foreign key(usuario,producto_id) references public.es_productos(usuario,id);
create index es_ventas_producto on public.es_ventas(usuario,producto_id);
grant insert(producto_id) on public.es_ventas to authenticated;
create table public.es_movimientos (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid(),
 producto_id uuid not null,
 fecha timestamptz not null default now(),
 unidades integer not null check(unidades<>0),
 motivo text not null check(length(btrim(motivo)) between 1 and 100),
 inicial boolean not null default false,
 venta_id uuid unique references public.es_ventas(id),
 foreign key(usuario,producto_id) references public.es_productos(usuario,id)
);
create index es_movimientos_producto on public.es_movimientos(usuario,producto_id,fecha desc);
alter table public.es_productos enable row level security;
alter table public.es_movimientos enable row level security;
revoke all on public.es_productos,public.es_movimientos from public,anon,authenticated;
grant select,insert(nombre,codigo,costo,precio,stock,minimo),update(nombre,codigo,costo,precio,minimo) on public.es_productos to authenticated;
grant select,insert(producto_id,unidades,motivo) on public.es_movimientos to authenticated;
create policy productos_propios on public.es_productos for all to authenticated using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));
create policy movimientos_propios on public.es_movimientos for all to authenticated using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));

create function privado.inventario() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.usuario is distinct from auth.uid() then raise exception 'Usuario inválido'; end if;
 if tg_table_name='es_productos' then
   if new.stock>0 then
     insert into public.es_movimientos(producto_id,unidades,motivo,inicial) values(new.id,new.stock,'Stock inicial',true);
   end if;
 elsif tg_table_name='es_ventas' then
   select nombre,costo into new.producto,new.costo_unitario from public.es_productos
     where usuario=new.usuario and id=new.producto_id for update;
   if not found then raise exception 'Producto no disponible'; end if;
 else
   update public.es_productos set stock=stock+new.unidades
     where id=new.producto_id and usuario=new.usuario and stock+new.unidades>=0;
   if not found then raise exception 'Stock insuficiente'; end if;
 end if;
 return new;
end $$;
create function privado.salida_venta() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.es_movimientos(producto_id,unidades,motivo,venta_id)
 values(new.producto_id,-new.cantidad,'Venta',new.id);
 return new;
end $$;
revoke all on function privado.inventario(),privado.salida_venta() from public,anon,authenticated;
create trigger inventario_inicial after insert on public.es_productos for each row execute function privado.inventario();
create trigger aplicar_movimiento before insert on public.es_movimientos for each row when (not new.inicial) execute function privado.inventario();
create trigger costo_venta before insert on public.es_ventas for each row when(new.producto_id is not null) execute function privado.inventario();
create trigger descontar_venta after insert on public.es_ventas for each row when(new.producto_id is not null) execute function privado.salida_venta();
notify pgrst,'reload schema';


create table public.es_pedidos (
 venta_id uuid primary key references public.es_ventas(id),
 usuario uuid not null default auth.uid() references auth.users(id),
 entrega date not null,
 detalle text not null check(length(btrim(detalle)) between 1 and 1000),
 estado text not null default 'Recibido' check (estado in
 ('Recibido','En diseño','Por aprobar','En producción','Listo','Entregado','Cancelado')),
 version integer not null default 1,
 historial jsonb not null default '[]'
);
create index es_pedidos_usuario_entrega on public.es_pedidos(usuario,entrega);
alter table public.es_pedidos enable row level security;
revoke all on public.es_pedidos from public,anon,authenticated;
grant select,insert(venta_id,entrega,detalle),update(entrega,detalle,estado) on public.es_pedidos to authenticated;
create policy pedidos_propios on public.es_pedidos for all to authenticated
 using (usuario=(select auth.uid()))
 with check (usuario=(select auth.uid()) and exists (
 select 1 from public.es_ventas v where v.id=venta_id and v.usuario=(select auth.uid())));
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
create trigger seguir_pedido before insert or update on public.es_pedidos for each row execute function privado.seguir_pedido();
notify pgrst,'reload schema';


create table public.es_egresos (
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
 foreign key(usuario,producto_id) references public.es_productos(usuario,id)
);
create index es_egresos_fecha on public.es_egresos(usuario,fecha desc,creado desc);
create index es_egresos_producto on public.es_egresos(usuario,producto_id);
alter table public.es_egresos enable row level security;
revoke all on public.es_egresos from public,anon,authenticated;
grant select,insert(id,fecha,categoria,concepto,proveedor,documento,medio,producto_id,cantidad,unitario),update(anulado) on public.es_egresos to authenticated;
create policy egresos_propios on public.es_egresos for all to authenticated
 using(usuario=(select auth.uid())) with check(usuario=(select auth.uid()));
create function privado.movimiento_compra() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.usuario is distinct from auth.uid() then raise exception 'Usuario inválido'; end if;
 if tg_op='UPDATE' and (old.anulado or not new.anulado) then raise exception 'Anulación inválida'; end if;
 if new.producto_id is not null then
   insert into public.es_movimientos(producto_id,unidades,motivo)
   values(new.producto_id,case when new.anulado then -new.cantidad else new.cantidad end,
          (case when new.anulado then 'Anulación de compra ' else 'Compra ' end)||new.id::text);
 end if;
 return new;
end $$;
revoke all on function privado.movimiento_compra() from public,anon,authenticated;
create trigger movimiento_compra after insert or update of anulado on public.es_egresos for each row execute function privado.movimiento_compra();
notify pgrst,'reload schema';


alter table public.es_ventas add column medio_pago text check(medio_pago in ('Efectivo','Transferencia','Tarjeta','Otro'));
alter table public.es_pagos add column medio text check(medio in ('Efectivo','Transferencia','Tarjeta','Otro'));
grant insert(medio_pago),update(medio_pago) on public.es_ventas to authenticated;
grant update(medio) on public.es_pagos to authenticated;
create policy clasificar_pago on public.es_pagos for update to authenticated
 using(medio is null and exists(select 1 from public.es_ventas v where v.id=venta and v.usuario=(select auth.uid())))
 with check(medio is not null and exists(select 1 from public.es_ventas v where v.id=venta and v.usuario=(select auth.uid())));
create or replace function privado.registrar_pago() returns trigger language plpgsql security definer set search_path='' as $$
declare importe bigint := new.pagado;
begin
 if tg_op='UPDATE' then
   importe:=new.pagado-old.pagado;
   if importe<=0 then raise exception 'El abono debe ser positivo'; end if;
 end if;
 if importe>0 then insert into public.es_pagos(venta,monto,medio) values(new.id,importe,new.medio_pago); end if;
 return new;
end $$;

create function public.es_resumen_caja(dia date) returns jsonb language sql stable security invoker set search_path='' as $$
 with movimientos as (
 select p.medio,p.monto ingreso,0::bigint egreso from public.es_pagos p
 where p.fecha >= (dia::timestamp at time zone 'America/Santiago')
 and p.fecha < ((dia+1)::timestamp at time zone 'America/Santiago')
 union all select e.medio,0,e.monto from public.es_egresos e where e.fecha=dia and not e.anulado
 ), totales as (
 select coalesce(medio,'Pendiente') medio,sum(ingreso) ingresos,sum(egreso) egresos from movimientos group by medio
 )
 select coalesce(jsonb_object_agg(medio,jsonb_build_object('ingresos',ingresos,'egresos',egresos)),'{}'::jsonb) from totales
$$;
revoke all on function public.es_resumen_caja(date) from public,anon;
grant execute on function public.es_resumen_caja(date) to authenticated;

create table public.es_cierres (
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
create index es_cierres_dia on public.es_cierres(usuario,dia desc,creado desc);
alter table public.es_cierres enable row level security;
revoke all on public.es_cierres from public,anon,authenticated;
grant select,insert(dia,fondo,contado,nota,resumen) on public.es_cierres to authenticated;
create policy cierres_propios on public.es_cierres for select to authenticated using(usuario=(select auth.uid()));
create policy guardar_cierre on public.es_cierres for insert to authenticated
 with check(usuario=(select auth.uid()) and not (resumen ? 'Pendiente') and resumen=public.es_resumen_caja(dia));
notify pgrst,'reload schema';


create function public.es_informe_ventas(desde date, hasta date) returns jsonb
language sql stable security invoker set search_path='' as $$
with limites as (
 select desde::timestamp at time zone 'America/Santiago' inicio,
 (hasta+1)::timestamp at time zone 'America/Santiago' fin
), v as (
 select v.*, (fecha at time zone 'America/Santiago')::date dia,
 cantidad*precio importe, cantidad::bigint*costo_unitario costo
 from public.es_ventas v, limites where fecha>=inicio and fecha<fin
), p as (
 select (fecha at time zone 'America/Santiago')::date dia,coalesce(medio,'Sin clasificar') medio,monto
 from public.es_pagos,limites where fecha>=inicio and fecha<fin
), e as (
 select fecha dia,categoria,monto,producto_id from public.es_egresos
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
 from v left join public.es_productos pr on pr.id=v.producto_id
 group by v.producto_id,1 order by unidades desc,monto desc,nombre limit 5
), clientes as (
 select coalesce(c.nombre,v.cliente) nombre,sum(v.importe) monto,count(*) operaciones
 from v left join public.es_clientes c on c.id=v.cliente_id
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
 'pedidos',coalesce((select jsonb_object_agg(estado,n) from (select estado,count(*) n from public.es_pedidos where entrega between desde and hasta group by estado) a),'{}'),
 'cierres',(select count(*) from public.es_cierres where dia between desde and hasta)
) from v
$$;
revoke all on function public.es_informe_ventas(date,date) from public,anon;
grant execute on function public.es_informe_ventas(date,date) to authenticated;
notify pgrst,'reload schema';

create policy solo_administradores on public.es_ventas as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_pagos as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_productos as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_movimientos as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_clientes as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_pedidos as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_egresos as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));

create policy solo_administradores on public.es_cierres as restrictive for all to authenticated
 using ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)))
 with check ((select exists(select 1 from public.administradores a where a.usuario_id=auth.uid() and a.activo)));
