-- Solo estampasur-ventas-dev (nncvliahfpunxtbeaqgo).
create table public.ventas (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 fecha timestamptz not null default now(),
 producto text not null check (length(btrim(producto)) between 1 and 120),
 cliente text check (length(cliente)<=100),
 cantidad integer not null check (cantidad>0),
 precio bigint not null check (precio>0 and precio*cantidad<=9007199254740991),
 pagado bigint not null default 0 check (pagado between 0 and precio*cantidad)
);
create index ventas_usuario_fecha on public.ventas(usuario,fecha desc);
create table public.pagos (
 id uuid primary key default gen_random_uuid(),
 venta uuid not null references public.ventas(id),
 fecha timestamptz not null default now(),
 monto bigint not null check (monto>0)
);
create index pagos_venta on public.pagos(venta);
alter table public.ventas enable row level security;
alter table public.pagos enable row level security;
revoke all on public.ventas,public.pagos from public,anon,authenticated;
grant select on public.ventas,public.pagos to authenticated;
grant insert (producto,cliente,cantidad,precio,pagado),update(pagado) on public.ventas to authenticated;
create policy propias on public.ventas for all to authenticated using (usuario=(select auth.uid())) with check (usuario=(select auth.uid()));
create policy ver_pagos on public.pagos for select to authenticated using (exists(select 1 from public.ventas v where v.id=venta and v.usuario=(select auth.uid())));
create schema if not exists privado;
create function privado.registrar_pago() returns trigger language plpgsql security definer set search_path='' as $$
declare importe bigint := new.pagado;
begin
 if tg_op='UPDATE' then
   importe := new.pagado-old.pagado;
   if importe<=0 then raise exception 'El abono debe ser positivo'; end if;
 end if;
 if importe>0 then insert into public.pagos(venta,monto) values(new.id,importe); end if;
 return new;
end $$;
revoke all on function privado.registrar_pago() from public,anon,authenticated;
create trigger registrar_pago after insert or update of pagado on public.ventas for each row execute function privado.registrar_pago();
