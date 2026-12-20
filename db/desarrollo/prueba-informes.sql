begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000009981');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009981';
insert into public.productos(nombre,codigo,precio,costo,stock) values('Polera','T',5000,2000,5);
insert into public.ventas(producto_id,producto,cantidad,precio,pagado,medio_pago) select id,nombre,2,precio,3000,'Efectivo' from public.productos;
update public.ventas set pagado=9000,medio_pago='Transferencia';
insert into public.egresos(fecha,concepto,categoria,medio,cantidad,unitario,producto_id) select '2025-01-02','Polera','Inventario','Efectivo',1,2000,id from public.productos;
insert into public.egresos(fecha,concepto,categoria,medio,cantidad,unitario) values('2025-01-02','Flete','Transporte','Efectivo',1,500),('2025-01-02','Anular','Otros','Efectivo',1,900);
update public.egresos set anulado=true where concepto='Anular';
reset role;
update public.ventas set fecha='2025-01-02 02:59:00+00' where usuario='00000000-0000-4000-8000-000000009981';
update public.pagos set fecha=case when monto=3000 then '2025-01-02 02:59:00+00'::timestamptz else '2025-01-02 03:00:00+00'::timestamptz end where venta in(select id from public.ventas where usuario='00000000-0000-4000-8000-000000009981');
set local role authenticated;
do $$
declare a jsonb:=public.informe_ventas('2025-01-01','2025-01-01'); b jsonb:=public.informe_ventas('2025-01-02','2025-01-02');
begin
if not (a @> '{"ventas":10000,"cobros":3000,"saldo":1000,"costo":4000,"sin_costo":0}' and b @> '{"ventas":0,"cobros":6000,"compras":2000,"gastos":500}') then raise exception 'totales incorrectos'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000009982';
do $$ begin if public.informe_ventas('2025-01-01','2025-01-02')->>'cobros'<>'0' then raise exception 'aislamiento';end if;end $$;
rollback;
