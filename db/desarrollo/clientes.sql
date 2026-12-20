-- Exclusivo para estampasur-ventas-dev
create table public.clientes (
 id uuid primary key default gen_random_uuid(),
 usuario uuid not null default auth.uid() references auth.users(id),
 nombre text not null check (length(btrim(nombre)) between 1 and 100),
 telefono text check (length(telefono)<=30),
 correo text check (length(correo)<=254),
 unique (usuario,id)
);
create index clientes_por_nombre on public.clientes(usuario,nombre);
alter table public.clientes enable row level security;
revoke all on public.clientes from public,anon,authenticated;
grant select,insert(nombre,telefono,correo),update(nombre,telefono,correo) on public.clientes to authenticated;
create policy clientes_propios on public.clientes for all to authenticated
 using (usuario=(select auth.uid())) with check (usuario=(select auth.uid()));
alter table public.ventas add column cliente_id uuid,
 add constraint ventas_cliente_fk foreign key (usuario,cliente_id) references public.clientes(usuario,id);
create index ventas_cliente on public.ventas(usuario,cliente_id);
grant insert(cliente_id) on public.ventas to authenticated;
notify pgrst,'reload schema';
