"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useDiaChile } from "./dia";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Producto } from "./inventario";

type Egreso = {
  id: string; fecha: string; categoria: string; concepto: string;
  proveedor: string | null; documento: string | null; medio: string;
  producto_id: string | null; cantidad: number; unitario: number;
  monto: number; anulado: boolean;
};
const campos = "id,fecha,categoria,concepto,proveedor,documento,medio,producto_id,cantidad,unitario,monto,anulado";
const categorias = ["Insumos", "Arriendo", "Servicios", "Transporte", "Publicidad", "Mantenimiento", "Otros"];
const pesos = new Intl.NumberFormat("es-CL", {style:"currency", currency:"CLP"});

const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";

async function cargar() {
  const filas: Egreso[] = [];
  for (;;) {
    const {data,error} = await createClient().from(recurso("egresos")).select(campos)
      .order("fecha",{ascending:false}).order("creado",{ascending:false}).order("id")
      .range(filas.length, filas.length+499);
    if (error) throw error;
    filas.push(...data);
    if (data.length<500) return filas;
  }
}

export function Egresos({productos,recargar}:{productos:Producto[];recargar:()=>Promise<void>}) {
  const [lista,setLista] = useState<Egreso[]|null>(null);
  const [compra,setCompra] = useState(false);
  const [cantidad,setCantidad] = useState("1");
  const [importe,setImporte] = useState("");
  const hoy=useDiaChile();
  const [seleccion,setMes] = useState<string|null>(null);
  const mes=seleccion??hoy.slice(0,7);
  const [filtro,setFiltro] = useState("Todos");
  const [texto,setTexto] = useState("");
  const [ocupado,setOcupado] = useState(false);
  const [mensaje,avisar] = useState("");
  const intento = useRef<string | null>(null);

  useEffect(()=>{
    let activo=true;
    cargar().then(datos=>{if(activo) setLista(datos);}).catch(()=>{
      if(activo) avisar("No se pudo cargar el historial de egresos. Recarga la página.");
    });
    return ()=>{activo=false;};
  },[]);

  async function registrar(form: HTMLFormElement) {
    if (!lista || ocupado) return;
    const datos=new FormData(form);
    const leer=(nombre:string)=>String(datos.get(nombre)??"").trim();
    const producto=productos.find(p=>p.id===leer("articulo"));
    const concepto=compra ? producto?.nombre : leer("concepto");
    if (!concepto) return avisar("Selecciona un producto o escribe el concepto.");
    const fecha=leer("fecha");
    intento.current ??= crypto.randomUUID();
    setOcupado(true);
    avisar("");
    try {
      const {data,error}=await createClient().from(recurso("egresos")).insert({
        id:intento.current,fecha,concepto,categoria:compra?"Inventario":leer("categoria"),
        medio:leer("medio"),proveedor:leer("proveedor")||null,documento:leer("documento")||null,
        producto_id:compra?producto?.id:null,cantidad:compra?Number(cantidad):1,unitario:Number(importe)
      }).select(campos).single();
      if(error) {
        avisar(error.code==="23505"?"Este registro ya existe. Recarga para verlo.":"No se confirmó el registro. Revisa el historial antes de reintentar.");
        return;
      }
      intento.current=null;
      setLista([data,...lista].sort((a,b)=>b.fecha.localeCompare(a.fecha)));
      setMes(fecha===hoy?null:fecha.slice(0,7));
      setFiltro("Todos");
      setTexto("");
      form.reset();
      setCantidad("1");
      setImporte("");
      avisar(compra?"Compra registrada y stock actualizado.":"Gasto registrado.");
      if(compra) await recargar();
    } catch { avisar("Recarga para comprobar el historial y el stock antes de reintentar."); }
    finally { setOcupado(false); }
  }

  async function anular(e:Egreso) {
    if(ocupado || !lista || !window.confirm("¿Anular "+e.concepto+" por "+pesos.format(e.monto)+"? "+
      (e.producto_id?"Se retirarán "+e.cantidad+" unidades del stock. ":"")+"Esta acción es definitiva.")) return;
    setOcupado(true);
    try {
      const {error}=await createClient().from(recurso("egresos")).update({anulado:true})
        .eq("id",e.id).eq("anulado",false).select("id").single();
      if(error) {
        avisar(error.message==="Stock insuficiente"?"No se anuló la compra. Faltan unidades en stock.":"No se confirmó la anulación. Recarga la página.");
        return;
      }
      setLista(lista.map(item=>item.id===e.id?{...item,anulado:true}:item));
      avisar("Registro anulado.");
      if(e.producto_id) await recargar();
    } catch { avisar("Recarga para comprobar la anulación y el stock."); }
    finally { setOcupado(false); }
  }

  const visibles=(lista??[]).filter(e=>e.fecha.startsWith(mes) &&
    (filtro==="Todos" || (filtro==="Compras" && e.producto_id) || (filtro==="Gastos" && !e.producto_id)) &&
    [e.concepto,e.categoria,e.proveedor,e.documento,e.medio].join(" ").toLowerCase().includes(texto.trim().toLowerCase()));
  const suma=(inventario:boolean)=>visibles.reduce((n,e)=>n+(!e.anulado && Boolean(e.producto_id)===inventario?e.monto:0),0);
  const gastos=suma(false), compras=suma(true);
  return <section className="es-modulo text-sm">
    <h2>Gastos y compras</h2>
    <p className="mt-3 text-slate-600">Registra pagos realizados. Las compras agregan stock sin cambiar el costo de referencia del catálogo.</p>
    <form className="my-4 rounded-lg bg-slate-50 p-4" onSubmit={e=>{e.preventDefault();void registrar(e.currentTarget);}}>
      <fieldset disabled={!lista || ocupado} className="grid gap-3 sm:grid-cols-3">
        <label>Tipo de egreso<select className={campo} value={compra?"Compra":"Gasto"} onChange={e=>{
          setCompra(e.target.value==="Compra");setCantidad("1");setImporte("");
        }}><option value="Gasto">Gasto operativo</option><option value="Compra">Compra de inventario</option></select></label>
        <label>Fecha de pago<input className={campo} name="fecha" type="date" required defaultValue={hoy} max={hoy}/></label>
        <label>Medio de pago<select className={campo} name="medio">{["Efectivo","Transferencia","Tarjeta","Otro"].map(m=><option key={m}>{m}</option>)}</select></label>
        {compra ? <>
          <label>Producto comprado<select className={campo} name="articulo" required defaultValue="" onChange={e=>{
            const p=productos.find(p=>p.id===e.target.value);setImporte(p?.costo?String(p.costo):"");
          }}><option value="" disabled>{productos.length?"Selecciona un producto":"Agrega un producto al catálogo"}</option>
            {productos.map(p=><option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
          </select></label>
          <label>Unidades compradas<input className={campo} type="number" min="1" required value={cantidad} onChange={e=>setCantidad(e.target.value)}/></label>
        </> : <>
          <label>Categoría<select className={campo} name="categoria">{categorias.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Concepto<input className={campo} name="concepto" required maxLength={160} placeholder="Ej. Despacho de pedidos"/></label>
        </>}
        <label>{compra?"Costo pagado por unidad ($)":"Monto pagado ($)"}<input className={campo} type="number" min="1" max="2147483647" required value={importe} onChange={e=>setImporte(e.target.value)}/></label>
        <label>Proveedor (opcional)<input className={campo} name="proveedor" maxLength={100}/></label>
        <label>Boleta o factura (opcional)<input className={campo} name="documento" maxLength={60}/></label>
        <div className="self-end"><strong>Total {pesos.format(Number(cantidad)*Number(importe))}</strong>
          <button className="mt-1 w-full rounded-lg bg-teal-800 p-2 font-semibold text-white disabled:opacity-50">{compra?"Registrar compra":"Registrar gasto"}</button>
        </div>
      </fieldset>
    </form>
    <p role="status" className="my-3 font-semibold">{mensaje}</p>
    <h3 className="text-base font-bold">Historial de egresos</h3>
    <div className="my-3 grid gap-3 sm:grid-cols-3">
      <label>Mes de pago<input type="month" className={campo} value={mes} onChange={e=>setMes(e.target.value)}/></label>
      <label>Mostrar<select className={campo} value={filtro} onChange={e=>setFiltro(e.target.value)}><option>Todos</option><option>Gastos</option><option>Compras</option></select></label>
      <label>Buscar egresos<input type="search" className={campo} value={texto} placeholder="Proveedor, concepto o boleta" onChange={e=>setTexto(e.target.value)}/></label>
    </div>
    <p className="rounded-lg bg-teal-50 p-3 text-teal-950">Gastos {pesos.format(gastos)} · Compras {pesos.format(compras)} · <strong>Total filtrado {pesos.format(gastos+compras)}</strong></p>
    {lista && !visibles.length && <p className="pt-3">Sin registros para este filtro.</p>}
    {visibles.map(e=><article key={e.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
      <div className="min-w-0 break-words">
        <strong>{e.concepto}</strong>
        <p>{e.fecha.split("-").reverse().join("/")} · {e.categoria} · {e.medio}</p>
        <p>{[e.proveedor,e.documento].filter(Boolean).join(" · ")}</p>
        {e.producto_id && <p>{e.cantidad} × {pesos.format(e.unitario)}</p>}
      </div>
      <strong className={e.anulado?"line-through":""}>{pesos.format(e.monto)}</strong>
      {e.anulado?<span>Anulado</span>:<button className="text-red-800 underline" disabled={ocupado} onClick={()=>void anular(e)}>Anular</button>}
    </article>)}
  </section>;
}
