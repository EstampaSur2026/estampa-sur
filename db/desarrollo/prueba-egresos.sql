begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000009982');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009982';
do $$
declare p uuid; e uuid;
begin
 insert into public.productos(nombre,codigo,costo,precio) values('Demo','QA',100,300) returning id into p;
 insert into public.egresos(fecha,concepto,categoria,medio,producto_id,cantidad,unitario) values(current_date,'Demo','Inventario','Efectivo',p,4,120) returning id into e;
 insert into public.egresos(fecha,concepto,categoria,medio,cantidad,unitario) values(current_date,'Envío','Transporte','Efectivo',1,50);
 if (select stock from public.productos where id=p)<>4 or (select sum(monto) from public.egresos)<>530 then raise exception 'suma';end if;
 insert into public.ventas(producto_id,producto,cantidad,precio) values(p,'Demo',1,300);
 begin update public.egresos set anulado=true where id=e;raise exception 'fallo';exception when raise_exception then if sqlerrm<>'Stock insuficiente' then raise;end if;end;
 if (select anulado from public.egresos where id=e) then raise exception 'anulación parcial';end if;
 insert into public.movimientos(producto_id,unidades,motivo) values(p,1,'Reposición');
 update public.egresos set anulado=true where id=e;
 if (select stock from public.productos where id=p)<>0 then raise exception 'stock';end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009983';
do $$ begin if exists(select from public.egresos) then raise exception 'aislamiento';end if;end $$;
rollback;
