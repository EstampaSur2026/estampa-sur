"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Cliente } from "./clientes";
import { saldo, type Venta } from "./ventas";

const estados = ["Recibido", "En diseño", "Por aprobar", "En producción", "Listo", "Entregado", "Cancelado"] as const;
type Estado = typeof estados[number];
type Pedido = {
  venta_id: string;
  entrega: string;
  detalle: string;
  estado: Estado;
  version: number;
  historial: {estado: Estado; fecha: string}[];
};
const cerrado = (estado: Estado) => estado === "Entregado" || estado === "Cancelado";
const zona = "America/Santiago";
const dia = () => new Date().toLocaleDateString("sv-SE", {timeZone: zona});
const fechaHora = (fecha: string) => new Date(fecha).toLocaleString("es-CL", {timeZone: zona, dateStyle:"short", timeStyle:"short"});
const pesos = new Intl.NumberFormat("es-CL", {style:"currency",currency:"CLP"});
const campos = "venta_id,entrega,detalle,estado,version,historial";
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";
const boton = "rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-50";

async function cargar() {
  const filas: Pedido[] = [];
  for (;;) {
    const {data,error} = await createClient().from(recurso("pedidos")).select(campos)
      .order("entrega").order("venta_id").range(filas.length,filas.length+499);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 500) return filas;
  }
}

function Ficha({pedido}:{pedido?:Pedido}) {
  return <>
    <label>Fecha de entrega<input className={campo} type="date" name="entrega" required defaultValue={pedido?.entrega}/></label>
    <label className="sm:col-span-2">Personalización e instrucciones
      <textarea className={campo} name="detalle" required maxLength={1000} rows={2} defaultValue={pedido?.detalle}
        placeholder="Ej. Polera negra M, logo blanco al pecho y nombre en la espalda"/>
    </label>
  </>;
}

export function Pedidos({ventas,clientes}:{ventas:Venta[];clientes:Cliente[]}) {
  const [lista,cambiar] = useState<Pedido[]|null>(null);
  const [mensaje,avisar] = useState("");
  const [ocupado,bloquear] = useState(false);
  const [busqueda,buscar] = useState("");
  const [filtro,filtrar] = useState("Activos");
  const [hoy,actualizarDia] = useState(dia);
  useEffect(()=>{
    let activo=true;
    cargar().then(datos=>{if(activo) cambiar(datos);}).catch(()=>{
      if(activo) avisar("No se pudieron cargar los pedidos. Recarga la página.");
    });
    const reloj=setInterval(()=>actualizarDia(dia()),60000);
    return ()=>{activo=false;clearInterval(reloj);};
  },[]);
  const pedidos=lista??[];
  const porId=new Map(ventas.map(v=>[v.id,v]));
  const nombres=new Map(clientes.map(c=>[c.id,c.nombre]));
  const asignadas=new Set(pedidos.map(p=>p.venta_id));
  const disponibles=ventas.filter(v=>!asignadas.has(v.id));
  const titulo=(v:Venta)=>[v.cliente_id && nombres.get(v.cliente_id) || v.cliente || "Sin cliente",v.cantidad+" × "+v.producto].join(" · ");
  const activos=pedidos.filter(p=>!cerrado(p.estado));
  const vencidos=activos.filter(p=>p.entrega<hoy);
  const visibles=pedidos.filter(p=>{
    const v=porId.get(p.venta_id);
    const texto=[v && titulo(v),p.detalle,p.venta_id].join(" ").toLowerCase();
    return texto.includes(busqueda.toLowerCase().trim()) && (filtro==="Todos" ||
      (filtro==="Activos" && !cerrado(p.estado)) ||
      (filtro==="Atrasados" && !cerrado(p.estado) && p.entrega<hoy) || filtro===p.estado);
  });

  async function guardar(form:HTMLFormElement,p?:Pedido) {
    if(ocupado || !lista) return;
    const datos=new FormData(form);
    const detalle=String(datos.get("detalle")).trim();
    const entrega=String(datos.get("entrega"));
    const estado=String(datos.get("estado")) as Estado;
    if(!detalle) return avisar("Escribe las instrucciones del pedido.");
    if(p && cerrado(estado)) {
      const v=porId.get(p.venta_id);
      const pendiente=v && saldo(v)>0 ? " Saldo pendiente "+pesos.format(saldo(v))+"." : "";
      if(!window.confirm("¿Marcar como "+estado+"? El pedido quedará cerrado."+pendiente+" Los pagos y el inventario no cambiarán.")) return;
    }
    bloquear(true);
    avisar("");
    try {
      const tabla=createClient().from(recurso("pedidos"));
      const op=p ? tabla.update({detalle,entrega,estado}).eq("venta_id",p.venta_id).eq("version",p.version)
        : tabla.insert({detalle,entrega,venta_id:String(datos.get("venta_id"))});
      const {data,error}=await op.select(campos).single();
      if(error) {
        avisar(error.code==="23505" || error.code==="PGRST116" ? "Otra pestaña modificó el pedido. Recarga antes de continuar." : "No se pudo confirmar el pedido. Recarga antes de reintentar.");
        return;
      }
      cambiar([...lista.filter(item=>item.venta_id!==data.venta_id),data].sort((a,b)=>a.entrega.localeCompare(b.entrega)));
      form.reset();
      if(!p){ buscar(""); filtrar("Activos"); }
      avisar("Pedido "+data.venta_id.slice(0,8)+" · "+data.estado+" guardado.");
    } finally { bloquear(false); }
  }

  return <section className="es-modulo text-sm">
    <h2>Pedidos y producción
      <span className="ml-3 text-sm text-teal-800">{activos.length} activos</span>
      {vencidos.length>0 && <span className="ml-2 text-sm text-red-700">{vencidos.length} atrasados</span>}
    </h2>
    <p className="my-3 text-slate-600">Crea un pedido por venta. Cambiar su estado o cancelarlo deja los pagos y el stock intactos.</p>
    {lista && (disponibles.length ? <form className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-3" onSubmit={e=>{e.preventDefault();void guardar(e.currentTarget);}}>
      <label className="sm:col-span-3">Venta para el pedido
        <select className={campo} name="venta_id" defaultValue="" required>
          <option value="" disabled>Selecciona una venta</option>
          {disponibles.map(v=><option key={v.id} value={v.id}>{titulo(v)} · {fechaHora(v.fecha)} · {v.id.slice(0,8)}</option>)}
        </select>
      </label>
      <Ficha/>
      <button disabled={ocupado} className={boton}>Crear pedido</button>
    </form> : <p className="rounded-lg bg-slate-50 p-3">Para crear otro pedido, registra una venta nueva.</p>)}
    <p role="status" className="my-3 font-semibold">{mensaje}</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="sm:col-span-2">Buscar pedidos<input className={campo} type="search" placeholder="Cliente, producto, detalle o número" value={busqueda} onChange={e=>buscar(e.target.value)}/></label>
      <label>Filtrar pedidos<select className={campo} value={filtro} onChange={e=>filtrar(e.target.value)}>
        {["Activos","Atrasados","Todos",...estados].map(s=><option key={s}>{s}</option>)}
      </select></label>
    </div>
    {lista && !visibles.length && <p className="mt-4 text-slate-600">Sin pedidos para este filtro.</p>}
    {visibles.map(p=>{
      const venta=porId.get(p.venta_id);
      const abierto=!cerrado(p.estado);
      const plazo=abierto && p.entrega<=hoy ? (p.entrega===hoy?"Hoy":"Atrasado") : "";
      return <article key={p.venta_id} className="mt-4 space-y-2 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="break-words text-base font-bold">#{p.venta_id.slice(0,8)} · {venta ? titulo(venta) : "Recarga para ver la venta"}</h3>
          <span className="rounded bg-teal-50 px-2 py-1 font-bold text-teal-900">{p.estado}</span>
        </div>
        <p><strong className={plazo?"text-red-700":""}>{plazo || "Entrega"} · {p.entrega.split("-").reverse().join("/")}</strong>
          {venta && (saldo(venta) ? " · Saldo "+pesos.format(saldo(venta)) : " · Pagada")}</p>
        <p className="whitespace-pre-wrap break-words">{p.detalle}</p>
        {abierto && <details key={p.version}>
          <summary className="cursor-pointer font-semibold text-teal-800">Actualizar pedido</summary>
          <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={e=>{e.preventDefault();void guardar(e.currentTarget,p);}}>
            <Ficha pedido={p}/>
            <label>Estado del pedido<select name="estado" defaultValue={p.estado} className={campo}>
              {estados.map(s=><option key={s}>{s}</option>)}
            </select></label>
            <button disabled={ocupado} className={boton+" self-end"}>Guardar pedido</button>
          </form>
        </details>}
        <details><summary className="cursor-pointer text-slate-600">Historial de estados</summary>
          <ol>{p.historial.map((h,i)=><li key={i}>{fechaHora(h.fecha)} · {h.estado}</li>)}</ol>
        </details>
      </article>;
    })}
  </section>;
}
