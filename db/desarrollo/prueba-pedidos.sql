begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000009991');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009991';
do $$
declare v uuid;
begin
 insert into public.ventas(producto,cantidad,precio,pagado) values('Prueba',2,5000,3000) returning id into v;
 insert into public.pedidos(venta_id,entrega,detalle) values(v,current_date,'Logo');
 begin insert into public.pedidos(venta_id,entrega,detalle) values(v,current_date,'Duplicado'); raise exception 'duplicado'; exception when unique_violation then null; end;
 update public.pedidos set estado='En producción' where venta_id=v;
 update public.pedidos set estado='Entregado' where venta_id=v;
 if (select jsonb_array_length(historial) from public.pedidos where venta_id=v)<>3 then raise exception 'historial'; end if;
 if (select pagado from public.ventas where id=v)<>3000 then raise exception 'pago'; end if;
 begin update public.pedidos set estado='Listo' where venta_id=v; raise exception 'reabierto'; exception when raise_exception then if sqlerrm<>'Pedido cerrado' then raise; end if; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009992';
do $$ begin if exists(select from public.pedidos) then raise exception 'aislamiento'; end if; end $$;
rollback;
