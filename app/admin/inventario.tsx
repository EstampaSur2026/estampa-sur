"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Venta } from "./ventas";

export type Producto = {
  id: string; codigo: string; nombre: string; costo: number;
  precio: number; stock: number; minimo: number;
};
type Movimiento = {id:string; fecha:string; unidades:number; motivo:string};
const campos = "id,codigo,nombre,costo,precio,stock,minimo";
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";
const boton = "rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white disabled:opacity-50";
const clp = new Intl.NumberFormat("es-CL",{style:"currency",currency:"CLP"});

export async function cargarProductos() {
  const lista: Producto[] = [];
  for (;;) {
    const {data,error} = await createClient().from(recurso("productos")).select(campos)
      .order("nombre").order("id").range(lista.length,lista.length+499);
    if(error) throw error;
    lista.push(...data);
    if(data.length < 500) return lista;
  }
}

export function Inventario({productos,ventas,recargar}:{
  productos:Producto[]; ventas:Venta[]; recargar:()=>Promise<void>;
}) {
  const [editar,setEditar] = useState<Producto|null>(null);
  const [busqueda,buscar] = useState("");
  const [bajos,filtrar] = useState(false);
  const [mensaje,avisar] = useState("");
  const [ocupado,bloquear] = useState(false);
  const [historial,mostrar] = useState<string|null>(null);
  const alertas = productos.filter(p=>p.stock<=p.minimo);
  const visibles = (bajos?alertas:productos).filter(p=>
    (p.codigo+" "+p.nombre).toLowerCase().includes(busqueda.trim().toLowerCase()));
  const ganancias = new Map<string,number>();
  for(const v of ventas) {
    if(v.producto_id && v.costo_unitario != null)
      ganancias.set(v.producto_id,(ganancias.get(v.producto_id)??0)+(v.precio-v.costo_unitario)*v.cantidad);
  }

  async function guardar(form:HTMLFormElement,p?:Producto) {
    if(ocupado) return;
    const datos = new FormData(form);
    const texto = (k:string)=>String(datos.get(k)??"").trim();
    const db = createClient();
    bloquear(true);
    avisar("");
    try {
      if(p) {
        const unidades = Number(texto("unidades"))*Number(texto("sentido"));
        const {error} = await db.from(recurso("movimientos")).insert({producto_id:p.id,unidades,motivo:texto("motivo")});
        if(error) throw error;
      } else {
        const valores = {nombre:texto("nombre"),codigo:texto("codigo"),precio:Number(texto("precio")),
          costo:Number(texto("costo")),minimo:Number(texto("minimo"))};
        const tabla = db.from(recurso("productos"));
        const op = editar ? tabla.update(valores).eq("id",editar.id) :
          tabla.insert({...valores,stock:Number(texto("stock"))});
        const {error} = await op.select("id").single();
        if(error) throw error;
        setEditar(null);
        buscar("");
        filtrar(false);
      }
      form.reset();
      await recargar();
      avisar(p?"Movimiento registrado.":"Producto guardado.");
    } catch(e) {
      const err = e as {code?:string;message?:string};
      avisar(err.code==="23505"?"Ya existe un producto con ese código.":
        err.message==="Stock insuficiente"?"Stock insuficiente para esa salida.":
        "Revisa los datos y recarga antes de reintentar.");
    } finally { bloquear(false); }
  }

  return <section className="es-modulo text-sm">
    <h2>Productos e inventario ({productos.length})
      {alertas.length>0 && <span className="ml-3 rounded bg-amber-100 px-2 py-1 text-sm text-amber-900">{alertas.length} con stock bajo</span>}
    </h2>
    <p className="mt-3 text-sm text-slate-600">Valor a costo {clp.format(productos.reduce((s,p)=>s+p.stock*p.costo,0))} · Cada código identifica una variante, por ejemplo POL-NEG-M.</p>
    <form key={editar?.id??"nuevo"} className="my-4 grid gap-3 text-sm sm:grid-cols-3" onSubmit={e=>{e.preventDefault();void guardar(e.currentTarget);}}>
      <label>Código<input className={campo} name="codigo" required maxLength={40} defaultValue={editar?.codigo}/></label>
      <label className="sm:col-span-2">Nombre del producto<input className={campo} name="nombre" required maxLength={120} defaultValue={editar?.nombre}/></label>
      <label>Costo unitario ($)<input className={campo} name="costo" type="number" min="0" required defaultValue={editar?.costo}/></label>
      <label>Precio de venta ($)<input className={campo} name="precio" type="number" min="1" required defaultValue={editar?.precio}/></label>
      <label>Stock mínimo<input className={campo} name="minimo" type="number" min="0" required defaultValue={editar?.minimo??0}/></label>
      {!editar && <label>Stock inicial<input className={campo} name="stock" type="number" min="0" required defaultValue="0"/></label>}
      <button className={boton+" self-end"} disabled={ocupado}>{editar?"Guardar cambios":"Agregar producto"}</button>
      {editar && <button type="button" onClick={()=>setEditar(null)}>Cancelar</button>}
    </form>
    <p role="status" className="my-2 font-medium">{mensaje}</p>
    <div className="flex flex-wrap items-center gap-3">
      <input className={campo+" sm:max-w-sm"} type="search" placeholder="Buscar por código o nombre" aria-label="Buscar productos" value={busqueda} onChange={e=>buscar(e.target.value)}/>
      <label><input type="checkbox" checked={bajos} onChange={e=>filtrar(e.target.checked)}/> Solo stock bajo</label>
    </div>
    {!visibles.length && <p className="mt-4 text-slate-600">{productos.length?"Sin coincidencias.":"Agrega tu primer producto para controlar su stock."}</p>}
    {visibles.map(p=><article key={p.id} className="mt-4 space-y-2 border-t pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <strong className="break-all text-base">{p.codigo} · {p.nombre}</strong>
        <span className={p.stock<=p.minimo?"font-bold text-amber-800":"text-teal-800"}>{p.stock===0?"Agotado":p.stock+" disponibles"} · Mínimo {p.minimo}</span>
        <button className="ml-auto underline" disabled={ocupado} onClick={()=>{setEditar(p);avisar("");}}>Editar producto</button>
      </div>
      <p>Costo {clp.format(p.costo)} · Precio {clp.format(p.precio)} · Margen unitario {clp.format(p.precio-p.costo)} · Ganancia bruta vendida {clp.format(ganancias.get(p.id)??0)}</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();void guardar(e.currentTarget,p);}}>
        <select aria-label="Tipo de movimiento" className={campo+" max-w-32"} name="sentido"><option value="1">Entrada</option><option value="-1">Salida</option></select>
        <input aria-label="Unidades" className={campo+" max-w-28"} name="unidades" type="number" min="1" required placeholder="Unidades"/>
        <input aria-label="Motivo" className={campo+" sm:max-w-52"} name="motivo" required maxLength={100} placeholder="Motivo del ajuste"/>
        <button className={boton} disabled={ocupado}>Ajustar stock</button>
      </form>
      <button className="text-teal-800 underline" aria-expanded={historial===p.id}
        onClick={()=>mostrar(historial===p.id?null:p.id)}>
        {historial===p.id?"Ocultar movimientos":"Últimos 20 movimientos"}
      </button>
      {historial===p.id && <Movimientos producto={p}/>}
    </article>)}
  </section>;
}

// La recarga del catálogo tras una compra o venta cambia la referencia del producto.
function Movimientos({producto}:{producto:Producto}) {
  const [resultado,guardar] = useState<{producto:Producto; filas:Movimiento[]|null}|null>(null);
  useEffect(()=>{
    let activo=true;
    async function leer() {
      const {data,error}=await createClient().from(recurso("movimientos"))
        .select("id,fecha,unidades,motivo").eq("producto_id",producto.id)
        .order("fecha",{ascending:false}).limit(20);
      if(activo) guardar({producto,filas:error?null:data});
    }
    void leer();
    return ()=>{activo=false;};
  },[producto]);
  if(resultado?.producto!==producto) return <p role="status">Actualizando movimientos…</p>;
  if(!resultado.filas) return <p role="alert">No se pudieron cargar los movimientos. Vuelve a abrir el historial.</p>;
  if(!resultado.filas.length) return <p>Sin movimientos</p>;
  return <ul>{resultado.filas.map(m=><li key={m.id}>
    {new Date(m.fecha).toLocaleString("es-CL",{timeZone:"America/Santiago"})} · {m.motivo} · {m.unidades>0?"+":""}{m.unidades}
  </li>)}</ul>;
}
