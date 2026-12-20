begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000009991');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009991';
do $$
declare v uuid; d date:=(now() at time zone 'America/Santiago')::date; r jsonb;
begin
insert into public.ventas(producto,cantidad,precio,pagado) values('QA',1,10000,3000) returning id into v;
if not(public.resumen_caja(d) ? 'Pendiente') then raise exception 'pago anterior';end if;
update public.pagos set medio='Efectivo' where venta=v;
update public.ventas set pagado=10000,medio_pago='Transferencia' where id=v;
r:=public.resumen_caja(d);
insert into public.egresos(fecha,categoria,concepto,medio,cantidad,unitario) values(d,'Servicios','Prueba','Efectivo',1,500);
begin
insert into public.cierres(dia,fondo,contado,nota,resumen) values(d,1000,3500,'',r);
raise exception 'resumen desactualizado';
exception when insufficient_privilege then null;end;
insert into public.cierres(dia,fondo,contado,nota,resumen) values(d,1000,3500,'',public.resumen_caja(d));
if (select esperado from public.cierres) is distinct from 3500 or (public.resumen_caja(d)#>>'{Transferencia,ingresos}')::int is distinct from 7000 or public.resumen_caja(d-1)<>'{}' then raise exception 'totales';end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009992';
do $$ begin if exists(select from public.cierres) then raise exception 'aislamiento'; end if; end $$;
rollback;
