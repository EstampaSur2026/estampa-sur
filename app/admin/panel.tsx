"use client";
import { produccion, tabla as recurso } from "@/lib/supabase/entorno";

import { useDiaChile } from "./dia";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { saldo, total, type Venta } from "./ventas";
import type { Producto } from "./inventario";
import type { Informe } from "./informes";

const secciones = {
  inicio:["Resumen","M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ventas:["Ventas y abonos","M2 4h3l3 12h11l3-9H6 M10 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0 M20 20a1 1 0 1 0-2 0 1 1 0 0 0 2 0"],
  clientes:["Clientes","M15 21v-2a6 5 0 0 0-12 0v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4q6 4 0 7M18 15q4 1 4 6"],
  inventario:["Inventario","M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10 M8 5l9 5"],
  pedidos:["Pedidos","M8 5H4v17h16V5h-4 M8 3h8v4H8z M8 12h8M8 16h5"],
  gastos:["Gastos y compras","M4 3h16v18l-4-2-4 2-4-2-4 2z M8 8h8M8 12h8M8 16h3"],
  caja:["Cierre de caja","M3 6h18v14H3z M3 10h18 M8 15h8 M8 3h8"],
  informes:["Informes","M3 3v18h18 M8 16v-5 M13 16V5 M18 16V8"],
};
type Seccion=keyof typeof secciones;
const suscribir=(fn:()=>void)=>{
  window.addEventListener("hashchange",fn);
  return ()=>window.removeEventListener("hashchange",fn);
};
function actual():Seccion {
  const id=window.location.hash.slice(1);
  return Object.hasOwn(secciones,id)?id as Seccion:"inicio";
}
export function useSeccion(){
  return useSyncExternalStore(suscribir,actual,()=>"inicio" as Seccion);
}
function Icono({ruta}:{ruta:string}){
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={ruta}/></svg>;
}
export function Marco({seccion,children}:{seccion:Seccion;children:React.ReactNode}){
  const dia=useDiaChile();
  const [menu,abrir]=useState(false);
  const [error,avisar]=useState(false);
  useEffect(()=>{
    window.scrollTo({top:0,behavior:"instant"});
    document.title=secciones[seccion][0]+" · EstampaSur";
  },[seccion]);
  return <div className="es-panel" onKeyDown={e=>{if(e.key==="Escape") abrir(false);}}>
    <aside className={menu?"es-nav desplegado":"es-nav"}>
      <div className="es-marca"><Image src="/estampasur-logo.png" alt="" width={52} height={52} unoptimized/>
        <div>EstampaSur<small>Administración</small></div>
        <button aria-controls="modulos" aria-expanded={menu} onClick={()=>abrir(!menu)}>{menu?"Cerrar":"Menú"} <Icono ruta={menu?"M5 5l14 14M5 19L19 5":"M3 5h18M3 12h18M3 19h18"}/></button>
      </div>
      <nav id="modulos" aria-label="Módulos">
        {Object.entries(secciones).map(([id,[nombre,ruta]])=><div key={id}>
          {id==="inicio" && <small>General</small>}
          {id==="ventas" && <small>Operaciones</small>}
          {id==="gastos" && <small>Finanzas</small>}
          <a href={"#"+id} aria-current={seccion===id?"page":undefined} onClick={()=>abrir(false)}><Icono ruta={ruta}/>{nombre}</a>
        </div>)}
        <footer><span>● &nbsp; {produccion?"Producción":"Desarrollo"}</span>
          <button onClick={async()=>{const {error}=await createClient().auth.signOut({scope:"local"});avisar(!!error);}}>
            <Icono ruta="M10 4H4v16h6M9 12h12M16 7l5 5-5 5"/> Cerrar sesión</button>
          {error && <p role="alert">No se pudo cerrar la sesión.</p>}
        </footer>
      </nav>
    </aside>
    <main className="es-main">
      <header className="es-top">
        <div><p>{new Date(dia+"T12:00:00Z").toLocaleDateString("es-CL",{timeZone:"America/Santiago",weekday:"long",day:"numeric",month:"long",year:"numeric"})}</p>
        <h1>{seccion==="inicio"?"Resumen general":secciones[seccion][0]}</h1></div>
        {seccion!=="ventas" && <a href="#ventas">＋ Nueva venta</a>}
      </header>
      {children}
    </main>
  </div>;
}

const clp=new Intl.NumberFormat("es-CL",{style:"currency",currency:"CLP"});
const colores=["#0085a6","#19865f","#d45319","#b34490","#7258bf"];
function fechas(n:number,fin:string) {
  return Array.from({length:n},(_,i)=>new Date(Date.parse(fin)-(n-1-i)*86400000).toISOString().slice(0,10));
}

export function Resumen({ventas,productos}:{ventas:Venta[];productos:Producto[]}){
  const [dias,periodo]=useState(7);
  const [informe,datos]=useState<Informe|null>(null);
  const [error,avisar]=useState(false);
  const [revision,recargar]=useState(0);
  const fechasDia=fechas(dias,useDiaChile());
  const desde=fechasDia[0],hasta=fechasDia[dias-1];
  useEffect(()=>{
    let activo=true;
    async function obtener(){
      const r=await createClient().rpc(recurso("informe_ventas"),{desde,hasta});
      if(activo){avisar(!!r.error);datos(r.data);}
    }
    void obtener();
    return ()=>{activo=false;};
  },[desde,hasta,revision]);
  const barras=fechasDia.map(d=>informe?.diario.find(f=>f.dia===d)??{dia:d,ventas:0,cobros:0});
  const pico=Math.max(1,...barras.flatMap(f=>[f.ventas,f.cobros]));
  const medios=Object.entries(informe?.medios??{}).sort((a,b)=>b[1]-a[1]);
  const base=informe?.cobros||1;
  const segmentos=medios.map(([,m],i)=>{
    const inicio=100*medios.slice(0,i).reduce((s,[,n])=>s+n,0)/base;
    const avance=inicio+100*m/base;
    return colores[i]+" "+inicio+"% "+avance+"%";
  });
  const bajo=productos.filter(p=>p.stock<=p.minimo);
  return <>
    <div className="es-periodo"><span>Actividad del período</span>
      <select aria-label="Período del resumen" value={dias} onChange={e=>{datos(null);periodo(Number(e.target.value));}}>
        {[7,14,30].map(n=><option key={n} value={n}>Últimos {n} días</option>)}
      </select>
    </div>
    {error?<button className="es-card" onClick={()=>{avisar(false);recargar(r=>r+1);}}>No se cargó el resumen. Reintentar</button>:!informe?<p role="status">Cargando resumen…</p>:<>
      <div className="es-kpis">
        {([
          ["Ventas",informe.ventas,"ventas",informe.operaciones===1?"1 operación":informe.operaciones+" operaciones"],
          ["Cobros",informe.cobros,"caja","Incluye abonos"],
          ["Egresos",informe.gastos+informe.compras,"gastos","Gastos y compras"],
          ["Flujo neto",informe.cobros-informe.gastos-informe.compras,"informes","Cobros menos egresos"]
        ] as const).map(([nombre,n,id,nota],i)=><a key={id} href={"#"+id} className="es-card">
          <span><i style={{color:colores[i],background:colores[i]+"16"}}><Icono ruta={secciones[id][1]}/></i>{nombre}</span>
          <strong>{clp.format(n)}</strong><small>{nota}</small></a>)}
      </div>
      <div className="es-graficos">
        <section className="es-card"><h2>Ventas y cobros</h2>
          <p className="es-leyenda"><i/>Ventas <i/>Cobros</p>
          <div className="es-barras">{barras.map((f,i)=><div key={f.dia} tabIndex={0} aria-label={fechaTexto(f.dia,f.ventas,f.cobros)}>
            <i style={{height:100*f.ventas/pico+"%"}}/><i style={{height:100*f.cobros/pico+"%"}}/>
            <small>{i%Math.ceil(dias/7)===0?f.dia.slice(5).split("-").reverse().join("/"):""}</small>
            <span style={{left:i<dias/2?0:"auto",right:i>=dias/2?0:"auto"}}>{fechaTexto(f.dia,f.ventas,f.cobros)}</span>
          </div>)}</div>
          {pico===1 && !informe.ventas && !informe.cobros && <p>Sin ventas ni cobros en el período.</p>}
        </section>
        <section className="es-card"><h2>Medios de pago</h2>
          <div className="es-anillo" style={{background:segmentos.length?"conic-gradient("+segmentos.join(",")+")":"#e8edf4"}}><strong>{clp.format(informe.cobros)}<small>recibidos</small></strong></div>
          {medios.length?medios.map(([m,n],i)=><p className="es-medio" key={m}><i style={{background:colores[i]}}/>{m}<b>{clp.format(n)}</b></p>):<p>Sin cobros en el período.</p>}
        </section>
      </div>
    </>}
    <div className="es-graficos">
      <section className="es-card"><h2>Últimas ventas <a href="#ventas">Ver todas →</a></h2>
        {!ventas.length && <p>Registra tu primera venta para verla aquí.</p>}
        {ventas.slice(0,5).map(v=><div className="es-fila" key={v.id}><div><b>{v.producto}</b><small>{v.cliente || "Sin cliente"} · {new Date(v.fecha).toLocaleDateString("es-CL",{timeZone:"America/Santiago"})}</small></div>
          <div>{clp.format(total(v))}<small style={{color:saldo(v)?"#a64313":"#147851"}}>{saldo(v)?"Saldo "+clp.format(saldo(v)):"Pagada"}</small></div></div>)}
      </section>
      <section className="es-card"><h2>Stock bajo <a href="#inventario">Inventario →</a></h2>
        {!bajo.length && <p>{productos.length?"Sin alertas de stock.":"Aún no hay productos."}</p>}
        {bajo.slice(0,5).map(p=><div className="es-fila" key={p.id}><div>{p.nombre}<small>{p.codigo}</small></div><b style={{color:"#a64313"}}>{p.stock} uds.</b></div>)}
      </section>
    </div>
  </>;
}
function fechaTexto(d:string,v:number,c:number){
  return d.split("-").reverse().join("/")+" · Ventas "+clp.format(v)+" · Cobros "+clp.format(c);
}
