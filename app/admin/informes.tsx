"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useDiaChile } from "./dia";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Diario = { dia: string; ventas: number; cobros: number; egresos: number };
export type Informe = {
  ventas: number; operaciones: number; unidades: number; saldo: number;
  costo: number; sin_costo: number; cobros: number; gastos: number; compras: number;
  diario: Diario[]; medios: Record<string, number>; categorias: Record<string, number>;
  productos: {nombre:string; unidades:number; monto:number}[];
  clientes: {nombre:string; operaciones:number; monto:number}[];
  pedidos: Record<string, number>; cierres: number;
};

const clp = new Intl.NumberFormat("es-CL", {style:"currency",currency:"CLP"});

const fecha = (dia:string) => dia.split("-").reverse().join("/");
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";
const boton = "rounded-lg border border-teal-800 px-3 py-2 font-semibold text-teal-900";

function descargar(datos:Informe,desde:string,hasta:string) {
  const filas = ["Fecha;Ventas CLP;Cobros CLP;Egresos CLP;Flujo neto CLP",
    ...datos.diario.map(d=>[d.dia,d.ventas,d.cobros,d.egresos,d.cobros-d.egresos].join(";")),
    ["Total",datos.ventas,datos.cobros,datos.gastos+datos.compras,datos.cobros-datos.gastos-datos.compras].join(";")];
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\uFEFF"+filas.join("\r\n")],{type:"text/csv;charset=utf-8"}));
  a.download="EstampaSur-"+desde+"-"+hasta+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function Barras({titulo,filas,moneda=true}:{titulo:string;filas:[string,number][];moneda?:boolean}) {
  const max=Math.max(1,...filas.map(f=>f[1]));
  return <section className="rounded-lg border border-slate-200 p-4">
    <h4 className="font-bold">{titulo}</h4>
    {!filas.length && <p className="mt-2 text-slate-500">Sin registros</p>}
    {filas.map(([nombre,n],i)=><div key={i} className="mt-3">
      <div className="flex justify-between gap-2"><span className="min-w-0 break-words">{nombre}</span><strong>{moneda?clp.format(n):n}</strong></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-700" style={{width:100*n/max+"%"}}/></div>
    </div>)}
  </section>;
}

function Resultado({d,desde,hasta}:{d:Informe;desde:string;hasta:string}) {
  const egresos=d.gastos+d.compras;
  const cifras = {
    "Ventas registradas":clp.format(d.ventas),
    "Cobros recibidos":clp.format(d.cobros),
    "Egresos pagados":clp.format(egresos),
    "Flujo neto":clp.format(d.cobros-egresos),
    "Ventas":d.operaciones,
    "Unidades":d.unidades,
    "Promedio por venta":d.operaciones?clp.format(d.ventas/d.operaciones):"—",
    "Saldo actual de esas ventas":clp.format(d.saldo)
  };
  return <div className="mt-4 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-bold">{fecha(desde)} al {fecha(hasta)} · Chile</h3>
      <button className={boton} onClick={()=>descargar(d,desde,hasta)}>Descargar resumen diario CSV</button>
    </div>
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {Object.entries(cifras).map(([k,v])=><div key={k} className="rounded-lg bg-slate-50 p-3">
        <p className="text-slate-600">{k}</p><strong className="break-all text-lg text-teal-900">{v}</strong>
      </div>)}
    </div>
    <p>Los cobros incluyen abonos a ventas anteriores. El flujo neto descuenta gastos y compras pagados, sin incluir el fondo de caja.</p>
    <section className="space-y-2 rounded-lg bg-teal-50 p-4">
      <h4 className="font-bold">Resultado operativo estimado</h4>
      <p>Gastos operativos {clp.format(d.gastos)} · Compras de inventario {clp.format(d.compras)}</p>
      {d.sin_costo ? <p className="font-semibold text-amber-900">Cálculo incompleto. Ventas sin costo registrado: {d.sin_costo}. Se omite la ganancia para evitar sobreestimarla.</p> :
        <p>Costo de unidades vendidas {clp.format(d.costo)} · Ganancia bruta {clp.format(d.ventas-d.costo)} · <strong>Resultado {clp.format(d.ventas-d.costo-d.gastos)}</strong></p>}
      <p className="text-xs">Se usa el costo de referencia guardado al vender. Las compras de inventario no se descuentan por segunda vez.</p>
    </section>
    <div className="grid gap-3 sm:grid-cols-2">
      <Barras titulo="Productos más vendidos · hasta 5 por unidades" filas={d.productos.map(p=>[p.nombre+" · "+clp.format(p.monto),p.unidades])} moneda={false}/>
      <Barras titulo="Clientes con más compras · hasta 5 por monto" filas={d.clientes.map(c=>[c.nombre+" · "+c.operaciones+" venta(s)",c.monto])}/>
      <Barras titulo="Cobros por medio de pago" filas={Object.entries(d.medios)}/>
      <Barras titulo="Egresos por categoría" filas={Object.entries(d.categorias)}/>
      <Barras titulo="Pedidos con entrega en el período · estado actual" filas={Object.entries(d.pedidos)} moneda={false}/>
      <div className="rounded-lg border border-slate-200 p-4"><h4 className="font-bold">Cierres de caja guardados</h4>
        <p className="my-2 text-2xl font-bold">{d.cierres}</p>Un mismo día puede tener varios arqueos.</div>
    </div>
    <h4 className="font-bold">Días con movimientos</h4>
    {!d.diario.length ? <p>Sin movimientos en este período.</p> :
      <div className="max-h-72 overflow-auto"><table className="w-full whitespace-nowrap text-right tabular-nums">
        <thead className="sticky top-0 bg-slate-100"><tr>{["Fecha","Ventas","Cobros","Egresos","Flujo neto"].map(t=><th className="p-2 first:text-left" key={t}>{t}</th>)}</tr></thead>
        <tbody>{d.diario.map(f=><tr key={f.dia} className="border-t"><td className="p-2 text-left">{fecha(f.dia)}</td>
          {[f.ventas,f.cobros,f.egresos,f.cobros-f.egresos].map((n,i)=><td className="p-2" key={i}>{clp.format(n)}</td>)}</tr>)}</tbody>
      </table></div>}
  </div>;
}

export function Informes({abierto}:{abierto:boolean}) {
  const hoy=useDiaChile();
  const [rango,cambiar]=useState<[string,string]|null>(null);
  const [desde,hasta]=rango??[hoy.slice(0,8)+"01",hoy];
  const [version,actualizar]=useState(0);
  const [datos,mostrar]=useState<Informe|null>(null);
  const [error,avisar]=useState(false);
  const valido=desde && hasta && desde<=hasta && hasta<=hoy;
  useEffect(()=>{
    if(!abierto || !valido) return;
    let activo=true;
    async function consultar(){
      const {data,error}=await createClient().rpc(recurso("informe_ventas"),{desde,hasta});
      if(activo) {
        avisar(Boolean(error));
        mostrar(error?null:data);
      }
    }
    void consultar();
    return ()=>{activo=false;mostrar(null);};
  },[abierto,desde,hasta,version,valido]);
  function periodo(a:string,b:string){
    mostrar(null);avisar(false);cambiar([a,b]);actualizar(v=>v+1);
  }
  return <section className="es-modulo text-sm">
    <h2>Informes y estadísticas</h2>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label>Desde<input className={campo} type="date" max={hoy} value={desde} onChange={e=>periodo(e.target.value,hasta)}/></label>
      <label>Hasta<input className={campo} type="date" max={hoy} value={hasta} onChange={e=>periodo(desde,e.target.value)}/></label>
      <button className={boton} onClick={()=>periodo(hoy,hoy)}>Hoy</button>
      <button className={boton} onClick={()=>periodo(hoy.slice(0,8)+"01",hoy)}>Este mes</button>
      <button className="rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white" onClick={()=>periodo(desde,hasta)}>Actualizar informe</button>
    </div>
    {!valido?<p role="alert">Selecciona un rango válido hasta hoy.</p>:error?<p role="alert">No se pudo cargar el informe. Pulsa Actualizar informe.</p>:
      datos?<Resultado d={datos} desde={desde} hasta={hasta}/>:<p role="status">Consultando movimientos…</p>}
  </section>;
}
