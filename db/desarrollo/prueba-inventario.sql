begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000009989');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009989';
do $$
declare p uuid; v uuid;
begin
insert into public.productos(nombre,codigo,costo,precio,stock,minimo) values('Demo','QA',300,800,5,2) returning id into p;
insert into public.movimientos(producto_id,unidades,motivo) values(p,2,'Entrada');
insert into public.ventas(producto_id,producto,cantidad,precio,pagado) values(p,'Demo',5,800,1000) returning id into v;
update public.ventas set pagado=4000 where id=v;
begin insert into public.ventas(producto_id,producto,cantidad,precio,pagado) values(p,'Demo',3,800,1000);raise exception 'falló control'; exception when raise_exception then if sqlerrm <> 'Stock insuficiente' then raise; end if;end;
if (select stock from public.productos where id=p) is distinct from 2 or (select sum(unidades) from public.movimientos where producto_id=p)<>2 or (select costo_unitario from public.ventas where id=v)<>300 then raise exception 'error stock';end if;
end $$;
select count(*) ventas,(select count(*) from public.pagos) pagos,(select count(*) from public.movimientos) movimientos from public.ventas;
rollback;
