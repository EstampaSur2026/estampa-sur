"use client";

import { produccion } from "@/lib/supabase/entorno";
import Image from "next/image";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function Acceso({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<string | null>();
  const [admin,autorizar] = useState<string|null>();
  const [mensaje, setMensaje] = useState("");
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_, session) => {
      setUsuario(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(()=>{
    if (!usuario || !produccion) return;
    let activo=true;
    async function verificar(){
      const {data}=await createClient().from("administradores").select("usuario_id")
        .eq("usuario_id",usuario).eq("activo",true).maybeSingle();
      if(activo) autorizar(data?.usuario_id ?? null);
    }
    void verificar();
    return ()=>{activo=false;};
  },[usuario]);
  if (usuario && produccion && admin!==usuario) return <main className="es-login">
    <section>{admin===undefined?"Comprobando acceso…":"No se pudo confirmar el acceso administrativo."}
      <button className="block underline" onClick={()=>createClient().auth.signOut({scope:"local"})}>Cerrar sesión</button>
    </section></main>;
  if (usuario === undefined) return <p>Comprobando sesión…</p>;
  if (usuario) return <div key={usuario}>{children}</div>;
  return <main className="es-login">
    <form className="mx-auto grid max-w-md gap-5 rounded-xl bg-white p-8 shadow" onSubmit={async e => {
      e.preventDefault();
      const datos = new FormData(e.currentTarget);
      const credenciales = {email:String(datos.get("email")).trim(),password:String(datos.get("password"))};
      const registro = !produccion && (e.nativeEvent as SubmitEvent).submitter?.id === "registro";
      const auth = createClient().auth;
      setMensaje("");
      const {error,data} = registro ? await auth.signUp(credenciales) : await auth.signInWithPassword(credenciales);
      if (error) setMensaje(error.message);
      else if (!data.session) setMensaje("Revisa tu correo para confirmar la cuenta y luego inicia sesión aquí.");
    }}>
      <Image src="/estampasur-logo.png" width={90} height={90} alt="EstampaSur" unoptimized/>
      <h1 className="text-2xl font-bold">EstampaSur · Ventas</h1>
      <p>{produccion?"Acceso exclusivo para administradores de EstampaSur.":"Entorno de desarrollo. Usa solo datos de prueba."}</p>
      <label>Correo<input required type="email" name="email" className="block w-full rounded border p-2" /></label>
      <label>Contraseña<input required type="password" name="password" minLength={8} className="block w-full rounded border p-2" /></label>
      <button className="rounded bg-teal-800 p-3 text-white">Iniciar sesión</button>
      {!produccion && <button id="registro" className="underline">Crear cuenta de prueba con estos datos</button>}
      <p role="status">{mensaje}</p>
    </form>
  </main>;
}
