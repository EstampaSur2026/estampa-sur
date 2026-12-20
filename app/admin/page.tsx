"use client";
import { disponible, tabla as recurso } from "@/lib/supabase/entorno";

import "./panel.css";
import { Marco, Resumen, useSeccion } from "./panel";
import { Informes } from "./informes";
import { Caja, Medio } from "./caja";
import { Egresos } from "./egresos";
import { Pedidos } from "./pedidos";
import { Inventario, cargarProductos, type Producto } from "./inventario";
import { Clientes, cargarClientes, type Cliente } from "./clientes";
import { Acceso } from "./acceso";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import { abonar, saldo, total, validar, type Venta } from "./ventas";


const pesos = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" });
const campo = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base";
const boton = "rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 disabled:opacity-50";


async function consultar() {
  const filas: Venta[] = [];
  for (;;) {
    const {data,error} = await createClient().from(recurso("ventas"))
      .select("id,fecha,producto,producto_id,costo_unitario,cliente,cliente_id,cantidad,precio,pagado")
      .order("fecha",{ascending:false}).order("id").range(filas.length, filas.length+499);
    if (error) throw new Error(error.message);
    filas.push(...data.map(validar));
    if (data.length < 500) return filas;
  }
}

export default function AdminPage() {
  if (!disponible) return <main className="es-login">Panel sin configurar.</main>;
  return <Acceso><Panel /></Acceso>;
}

function Panel() {
  const seccion=useSeccion();
  const [productos,setProductos] = useState<Producto[]>([]);
  const [productoId,seleccionar] = useState("");
  const elegido = productos.find(p=>p.id===productoId);
  async function recargar() { setProductos(await cargarProductos()); }
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ocupado, bloquear] = useState(false);
  const [ventas, cambiar] = useState<Venta[] | null>(null);
  const [error, avisar] = useState("");
  const [cantidad, unidades] = useState("1");
  const [precio, valor] = useState("");
  const [soloDeuda, filtrar] = useState(false);
  const importe = Number(cantidad) * Number(precio);

  useEffect(() => {
    {
      let activo = true;
      cargarProductos().then(p=>{if(activo) setProductos(p);}).catch(()=>avisar("No se pudo cargar el catálogo."));
      Promise.all([consultar(), cargarClientes()]).then(([datos, contactos]) => { if (activo) { cambiar(datos); setClientes(contactos); } })
        .catch(() => { if (activo) avisar("No se pudo cargar el historial. Recarga la página."); });
      return () => { activo = false; };
    }
  }, []);

  async function guardar(actualizar: (lista: Venta[]) => Venta[], anterior?: Venta, medio?: string) {
    if (ocupado || !ventas) return false;
    bloquear(true);
    try {
      {
        const siguiente = actualizar(ventas);
        const tabla = createClient().from(recurso("ventas"));
        const {producto, producto_id, cliente, cliente_id, cantidad, precio, pagado} = siguiente[0];
        const operacion = anterior
          ? tabla.update({medio_pago:medio, pagado: siguiente.find(v => v.id === anterior.id)!.pagado})
              .eq("id", anterior.id).eq("pagado", anterior.pagado)
          : tabla.insert({medio_pago:pagado ? medio : null, producto, producto_id, cliente, cliente_id, cantidad, precio, pagado});
        const {data, error} = await operacion.select("id,fecha,producto,producto_id,costo_unitario,cliente,cliente_id,cantidad,precio,pagado").single();
        if (error?.message==="Stock insuficiente") {
          await recargar();
          throw new Error("Stock insuficiente. Revisa las unidades disponibles.");
        }
        if (error) throw new Error("No se confirmó el guardado. Recarga el historial antes de reintentar.");
        cambiar(anterior ? ventas.map(v => v.id === anterior.id ? data : v) : [data, ...ventas]);
        avisar("");
        if (!anterior && producto_id) {
          try { await recargar(); } catch { avisar("Venta registrada. Recarga para actualizar el stock."); }
        }
        return true;
      }
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No se pudo guardar.");
      return false;
    } finally { bloquear(false); }
  }

  const lista = ventas ?? [];
  const suma = (fn: (v: Venta) => number) => lista.reduce((n, v) => n + fn(v), 0);
  const visibles = soloDeuda ? lista.filter(v => saldo(v) > 0) : lista;
  const registro = <div className="es-ventas">
        <section aria-label="Totales históricos" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Object.entries({
            "Ventas acumuladas": pesos.format(suma(total)),
            "Unidades vendidas": suma(v => v.cantidad),
            "Pagos recibidos": pesos.format(suma(v => v.pagado)),
            "Saldo pendiente": pesos.format(suma(saldo)),
          }).map(([nombre, dato]) => (
            <div key={nombre} className="rounded-xl bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">{nombre}</p>
              <strong className="break-all text-xl text-teal-800">{ventas ? dato : "…"}</strong>
            </div>
          ))}
        </section>

        <form className="rounded-xl bg-white p-5 shadow-sm" onSubmit={async e => {
          e.preventDefault();
          const form = e.currentTarget;
          const datos = new FormData(form);
          if (Number(datos.get("pago"))>0 && !datos.get("medio_pago")) {
            avisar("Selecciona el medio del pago inicial.");return;
          }
          const contacto = clientes.find(c => c.id === datos.get("cliente_id"));
          if (await guardar(actual => [validar({
            id: crypto.randomUUID(), fecha: new Date().toISOString(),
            cliente_id: contacto?.id ?? null,
            cliente: contacto?.nombre ?? (String(datos.get("cliente") ?? "").trim() || null),
            producto_id: elegido?.id ?? null,
            producto: elegido?.nombre ?? String(datos.get("producto")).trim(), cantidad: Number(cantidad),
            precio: Number(precio), pagado: Number(datos.get("pago")),
          }), ...actual], undefined, String(datos.get("medio_pago")))) {
            form.reset();
            seleccionar("");
            unidades("1");
            valor("");
            filtrar(false);
          }
        }}>
          <h2 className="text-xl font-bold">Nueva venta</h2>
          <label className="mt-3 block text-sm">Cliente (opcional){<select className={campo} name="cliente_id">
            <option value="">Sin cliente asociado</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{[c.nombre,c.telefono || c.correo].filter(Boolean).join(" · ")}</option>)}
          </select>}</label>
          {<label className="mt-3 block text-sm">Producto del catálogo
            <select className={campo} value={productoId} onChange={e=>{
              const p=productos.find(item=>item.id===e.target.value);
              seleccionar(e.target.value);
              valor(p ? String(p.precio) : "");
            }}>
              <option value="">Venta manual · sin descuento de stock</option>
              {productos.map(p=><option key={p.id} value={p.id} disabled={!p.stock}>{p.codigo} · {p.nombre} · Stock {p.stock}</option>)}
            </select>
          </label>}
          <div className="my-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            {elegido ? <p className="self-center">Disponibles: {elegido.stock} · Margen bruto {pesos.format(importe-elegido.costo*Number(cantidad))}</p> : <label>Producto<input className={campo} required name="producto" maxLength={120} placeholder="Ej. Polera estampada" /></label>}
            <label>Cantidad<input className={campo} required type="number" min="1" max={elegido?.stock} value={cantidad} onChange={e => unidades(e.target.value)} /></label>
            <label>Precio unitario ($)<input className={campo} required type="number" min="1" value={precio} onChange={e => valor(e.target.value)} /></label>
            <label>Pago inicial ($)<input className={campo} required type="number" min="0" max={importe} defaultValue="0" name="pago" /></label>
          </div>
          {<div className="mb-4 max-w-xs"><Medio label="Medio del pago inicial (si corresponde)" obligatorio={false}/></div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <strong>Total {pesos.format(importe)}</strong>
            <button className={boton} disabled={!ventas || ocupado}>Registrar venta</button>
          </div>
        </form>
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <div className="flex flex-wrap justify-between gap-3 pb-4">
            <h2 className="text-xl font-bold">Historial de ventas</h2>
            <label><input type="checkbox" checked={soloDeuda} onChange={e => filtrar(e.target.checked)} /> Solo con saldo</label>
          </div>
          {ventas && !visibles.length && <p>{soloDeuda ? "No hay saldos pendientes." : "Aún no registras ventas."}</p>}
          {visibles.map(v => (
            <article key={v.id} className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 py-4">
              <div className="min-w-0 break-words">
                <h3 className="font-bold">{v.producto}</h3>
                {v.cliente && <p>{clientes.find(c => c.id === v.cliente_id)?.nombre ?? v.cliente}</p>}
                <p className="text-sm text-slate-600">{new Date(v.fecha).toLocaleString("es-CL", {timeZone:"America/Santiago"})} · {v.cantidad} × {pesos.format(v.precio)}</p>
                <p>Total {pesos.format(total(v))} · Pagado {pesos.format(v.pagado)}</p>
                <strong className="text-teal-800">{saldo(v) ? "Saldo " + pesos.format(saldo(v)) : "Pagada"}</strong>
              </div>
              {saldo(v) > 0 && <form className="flex flex-wrap items-end gap-2" onSubmit={async e => {
                e.preventDefault();
                const form = e.currentTarget;
                const monto = Number(new FormData(form).get("abono"));
                if (await guardar(actual => {
                  if (!actual.some(item => item.id === v.id && item.pagado === v.pagado)) {
                    throw new Error("La venta cambió en otra pestaña. Recarga la página.");
                  }
                  return actual.map(item => item.id === v.id ? abonar(item, monto) : item);
                }, v, String(new FormData(form).get("medio_pago")))) form.reset();
              }}>
                <label className="w-32 text-sm">Abono ($)<input className={campo} required name="abono" type="number" min="1" max={saldo(v)} /></label>
                {<Medio label="Medio del abono"/>}
                <button disabled={ocupado} className={boton}>Abonar</button>
              </form>}
            </article>
          ))}
        </section>
  </div>;
  return <Marco seccion={seccion}>
    <div>
        {error && <p role="alert" className="rounded-lg bg-red-100 p-3 text-red-900">{error}</p>}
      {!ventas && !error && <p role="status">Cargando datos…</p>}
      {ventas && seccion==="inicio" && <Resumen ventas={ventas} productos={productos}/>}
      <div hidden={seccion!=="ventas"}>{registro}</div>
      <div hidden={seccion!=="clientes"}>{ventas && <Clientes clientes={clientes} ventas={ventas} actualizar={setClientes} />}</div>
      <div hidden={seccion!=="inventario"}>{ventas && <Inventario productos={productos} ventas={ventas} recargar={recargar} />}</div>
      <div hidden={seccion!=="pedidos"}>{ventas && <Pedidos ventas={ventas} clientes={clientes} />}</div>
      <div hidden={seccion!=="gastos"}>{ventas && <Egresos productos={productos} recargar={recargar} />}</div>
      <div hidden={seccion!=="caja"}>{ventas && <Caja abierta={seccion==="caja"} ventas={ventas} />}</div>
      <div hidden={seccion!=="informes"}>{ventas && <Informes abierto={seccion==="informes"} />}</div>
    </div>
  </Marco>;
}
