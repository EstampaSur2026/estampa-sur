"use client";
import { tabla as recurso } from "@/lib/supabase/entorno";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { saldo, total, type Venta } from "./ventas";

export type Cliente = { id: string; nombre: string; telefono: string | null; correo: string | null };
const campos = "id,nombre,telefono,correo";
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-base";
const pesos = new Intl.NumberFormat("es-CL", {style:"currency",currency:"CLP"});

export async function cargarClientes() {
  const filas: Cliente[] = [];
  for (;;) {
    const {data,error} = await createClient().from(recurso("clientes")).select(campos)
      .order("nombre").order("id").range(filas.length, filas.length+499);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 500) return filas;
  }
}

export function Clientes({clientes, ventas, actualizar}: {
  clientes: Cliente[]; ventas: Venta[]; actualizar: (clientes: Cliente[]) => void;
}) {
  const [editar, elegir] = useState<Cliente | null>(null);
  const [buscar, filtrar] = useState("");
  const [mensaje, avisar] = useState("");
  const [ocupado, bloquear] = useState(false);
  const resumen = new Map<string,{cantidad:number; importe:number; deuda:number}>();
  for (const v of ventas) {
    if (!v.cliente_id) continue;
    const r = resumen.get(v.cliente_id) ?? {cantidad:0,importe:0,deuda:0};
    r.cantidad++;
    r.importe += total(v);
    r.deuda += saldo(v);
    resumen.set(v.cliente_id,r);
  }
  const visibles = clientes.filter(c => [c.nombre,c.telefono,c.correo].join(" ").toLowerCase().includes(buscar.trim().toLowerCase()));
  return <section className="es-modulo text-sm">
    <h2>Clientes ({clientes.length})</h2>
    <form key={editar?.id ?? "nuevo"} className="my-4 grid gap-3 text-sm sm:grid-cols-3" onSubmit={async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const datos = new FormData(form);
      const leer = (campo:string) => String(datos.get(campo) ?? "").trim();
      const valores = {nombre:leer("nombre"), telefono:leer("telefono") || null, correo:leer("correo") || null};
      if (!valores.nombre) return avisar("Escribe el nombre del cliente.");
      bloquear(true);
      try {
        const tabla = createClient().from(recurso("clientes"));
        const solicitud = editar ? tabla.update(valores).eq("id",editar.id) : tabla.insert(valores);
        const {data,error} = await solicitud.select(campos).single();
        if (error) throw error;
        actualizar([...clientes.filter(c => c.id !== data.id),data].sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")));
        elegir(null);
        filtrar("");
        form.reset();
        avisar("Cliente guardado.");
      } catch { avisar("No se pudo confirmar el guardado. Recarga antes de reintentar."); }
      finally { bloquear(false); }
    }}>
      <label>Nombre del cliente<input className={campo} required name="nombre" maxLength={100} defaultValue={editar?.nombre} /></label>
      <label>Teléfono<input className={campo} type="tel" name="telefono" maxLength={30} defaultValue={editar?.telefono ?? ""} /></label>
      <label>Correo del cliente<input className={campo} type="email" name="correo" maxLength={254} defaultValue={editar?.correo ?? ""} /></label>
      <button disabled={ocupado} className="rounded-lg bg-teal-800 p-2 font-semibold text-white">{editar ? "Guardar cambios" : "Agregar cliente"}</button>
      {editar && <button type="button" disabled={ocupado} onClick={()=>elegir(null)}>Cancelar</button>}
      <p role="status">{mensaje}</p>
    </form>
    <input className={campo} type="search" aria-label="Buscar clientes" placeholder="Buscar por nombre, teléfono o correo" value={buscar} onChange={e=>filtrar(e.target.value)} />
    {!visibles.length && <p className="mt-3 text-slate-600">{buscar ? "Sin coincidencias." : "Aún no tienes clientes registrados."}</p>}
    {visibles.map(c=>{
      const r = resumen.get(c.id);
      return <div key={c.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <div className="min-w-0 break-words"><strong>{c.nombre}</strong><p>{[c.telefono,c.correo].filter(Boolean).join(" · ")}</p></div>
        <p>{r?.cantidad ?? 0} ventas · Total {pesos.format(r?.importe ?? 0)} · Saldo {pesos.format(r?.deuda ?? 0)}</p>
        <button className="text-teal-800 underline" disabled={ocupado} onClick={()=>{elegir(c);avisar("");}}>Editar</button>
      </div>;
    })}
  </section>;
}
