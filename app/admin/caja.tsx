"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useDiaChile } from "./dia";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Venta } from "./ventas";

const medios = ["Efectivo","Transferencia","Tarjeta","Otro"];
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";
const boton = "rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-50";
const clp = new Intl.NumberFormat("es-CL",{style:"currency",currency:"CLP"});
const zona = "America/Santiago";
const fechaLocal = (d:Date) => d.toLocaleDateString("sv-SE",{timeZone:zona});
const hora = (s:string)=>new Date(s).toLocaleString("es-CL",{timeZone:zona});
type Resumen = Record<string,{ingresos:number;egresos:number}>;
type Cierre = {id:string;dia:string;creado:string;fondo:number;contado:number;esperado:number;nota:string;resumen:Resumen};
type Pago = {id:string;fecha:string;venta:string;monto:number};

export function Medio({label,obligatorio=true}:{label:string;obligatorio?:boolean}) {
  return <label className="text-sm">{label}
    <select className={campo} name="medio_pago" defaultValue="" required={obligatorio}>
      <option value="">Seleccionar</option>
      {medios.map(m=><option key={m}>{m}</option>)}
    </select>
  </label>;
}

function Desglose({datos}:{datos:Resumen}) {
  const filas=datos.Pendiente?[...medios,"Pendiente"]:medios;
  const sumar=(k:"ingresos"|"egresos")=>Object.values(datos).reduce((s,r)=>s+r[k],0);
  return <div className="overflow-x-auto"><table className="my-3 w-full text-right tabular-nums">
    <thead><tr><th className="text-left">Medio</th><th>Ingresos</th><th>Egresos</th><th>Neto</th></tr></thead>
    <tbody>{[...filas,"Total"].map(m=>{
      const i=m==="Total"?sumar("ingresos"):datos[m]?.ingresos??0;
      const e=m==="Total"?sumar("egresos"):datos[m]?.egresos??0;
      return <tr key={m} className="border-t last:bg-teal-50 last:font-bold"><td className="py-2 text-left">{m}</td>
        <td>{clp.format(i)}</td><td>{clp.format(e)}</td><td>{clp.format(i-e)}</td></tr>;
    })}</tbody>
  </table></div>;
}

async function cargar(dia:string) {
  const db=createClient();
  const [res,hist]=await Promise.all([
    db.rpc(recurso("resumen_caja"),{dia}),
    db.from(recurso("cierres")).select("id,dia,creado,fondo,contado,esperado,nota,resumen").eq("dia",dia).order("creado",{ascending:false})
  ]);
  if(res.error || hist.error) throw new Error();
  const pendientes:Pago[]=[];
  if(res.data.Pendiente) {
    for(;;) {
      const {data,error}=await db.from(recurso("pagos")).select("id,fecha,venta,monto").is("medio",null)
        .order("id").range(pendientes.length,pendientes.length+499);
      if(error) throw error;
      pendientes.push(...data);
      if(data.length<500) break;
    }
  }
  return {resumen:res.data as Resumen,historial:hist.data as Cierre[],
    pagos:pendientes.filter(p=>fechaLocal(new Date(p.fecha))===dia)};
}

export function Caja({ventas,abierta}:{ventas:Venta[];abierta:boolean}) {
  const hoy=useDiaChile();
  const [seleccion,elegir]=useState<string|null>(null);
  const dia=seleccion??hoy;
  const [datos,mostrar]=useState<Awaited<ReturnType<typeof cargar>>|null>(null);
  const [mensaje,avisar]=useState("");
  const [version,refrescar]=useState(0);
  const [ocupado,bloquear]=useState(false);
  const [fondo,inicial]=useState("0");
  const [contado,contar]=useState("");
  const [nota,anotar]=useState("");
  useEffect(()=>{
    if(!abierta || !dia) return;
    let activo=true;
    cargar(dia).then(d=>{if(activo){mostrar(d);avisar(m=>m.startsWith("No se pudo consultar")?"":m);}}).catch(()=>{
      if(activo) avisar("No se pudo consultar la caja. Pulsa Actualizar.");
    });
    return ()=>{activo=false;mostrar(null);};
  },[abierta,dia,version]);

  function actualizar(texto="") {
    mostrar(null);
    avisar(texto);
    refrescar(v=>v+1);
  }
  async function guardar(pago?:Pago,medio?:string) {
    if(!datos || ocupado) return;
    if(pago && !window.confirm("¿Asignar "+medio+" al pago de "+clp.format(pago.monto)+"? Esta clasificación queda fija.")) return;
    if(!pago && !window.confirm("¿Guardar el arqueo del "+dia.split("-").reverse().join("/")+"? Se conservarán los cierres anteriores.")) return;
    bloquear(true);
    try {
      const db=createClient();
      const op=pago ? db.from(recurso("pagos")).update({medio}).eq("id",pago.id).is("medio",null)
        :db.from(recurso("cierres")).insert({dia,fondo:Number(fondo),contado:Number(contado),nota:nota.trim(),resumen:datos.resumen});
      const {error}=await op.select("id").single();
      if(error) return actualizar("No se confirmó el registro. Revisa los movimientos actualizados y el historial.");
      if(!pago){contar("");anotar("");}
      actualizar(pago?"Medio registrado.":"Cierre guardado.");
    } finally {bloquear(false);}
  }
  const efectivo=datos?.resumen.Efectivo;
  const esperado=Number(fondo)+(efectivo?.ingresos??0)-(efectivo?.egresos??0);
  const diferencia=Number(contado)-esperado;
  return <section className="es-modulo text-sm">
    <h2>Cierre de caja</h2>
    <div className="my-3 flex flex-wrap items-end gap-3">
      <label>Día de caja · Chile<input type="date" className={campo} max={hoy} value={dia} disabled={ocupado} onChange={e=>{
        elegir(e.target.value);inicial("0");contar("");anotar("");actualizar();
      }}/></label>
      <button className={boton} disabled={ocupado || !dia} onClick={()=>actualizar()}>Actualizar</button>
    </div>
    <p>Se cuentan los pagos y abonos recibidos ese día y los egresos vigentes. Actualiza si registraste movimientos con la caja abierta.</p>
    <p role="status" className="my-2 font-semibold">{mensaje}</p>
    {datos && <>
      <Desglose datos={datos.resumen}/>
      {datos.resumen.Pendiente ? <div className="rounded-lg bg-amber-50 p-3">
        <strong>Clasifica los pagos anteriores para calcular el efectivo.</strong>
        {datos.pagos.map(p=><form key={p.id} className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e=>{
          e.preventDefault();void guardar(p,String(new FormData(e.currentTarget).get("medio_pago")));
        }}>
          <p>{hora(p.fecha)} · {ventas.find(v=>v.id===p.venta)?.producto} · {clp.format(p.monto)}</p>
          <Medio label="Medio del pago"/><button className={boton} disabled={ocupado}>Asignar</button>
        </form>)}
      </div> : <form onSubmit={e=>{e.preventDefault();void guardar();}}>
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={ocupado}>
          <label>Fondo inicial ($)<input className={campo} required type="number" min="0" max={Number.MAX_SAFE_INTEGER} value={fondo} onChange={e=>{elegir(dia);inicial(e.target.value);}}/></label>
          <label>Efectivo contado ($)<input className={campo} required type="number" min="0" max={Number.MAX_SAFE_INTEGER} value={contado} onChange={e=>{elegir(dia);contar(e.target.value);}}/></label>
          <p className="text-lg font-bold">Efectivo esperado {clp.format(esperado)}</p>
          <p className="text-lg font-bold" aria-live="polite">{!contado?"Ingresa el conteo":diferencia===0?"Caja cuadrada":(diferencia>0?"Sobrante ":"Faltante ")+clp.format(Math.abs(diferencia))}</p>
          <label className="sm:col-span-2">Observación (opcional)<input className={campo} maxLength={500} value={nota} onChange={e=>{elegir(dia);anotar(e.target.value);}}/></label>
          <button className={boton}>Guardar cierre</button>
        </fieldset>
      </form>}
      <h3 className="mt-5 font-bold">Cierres del día ({datos.historial.length})</h3>
      <p className="text-slate-600">Cada cierre guarda una copia. Puedes seguir registrando movimientos y hacer otro arqueo.</p>
      {datos.historial.map(c=><details key={c.id} className="mt-3 border-t pt-2">
        <summary className="cursor-pointer">{hora(c.creado)} · Contado {clp.format(c.contado)} · Diferencia {clp.format(c.contado-c.esperado)}</summary>
        <p>Fondo {clp.format(c.fondo)} · Esperado {clp.format(c.esperado)}</p>
        <p className="break-words">{c.nota}</p><Desglose datos={c.resumen}/>
      </details>)}
    </>}
  </section>;
}
