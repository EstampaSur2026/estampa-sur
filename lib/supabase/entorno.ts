// Solo identificadores públicos. Nunca usar una clave secret o service_role aquí.
export const produccion = process.env.NEXT_PUBLIC_ESTAMPA_ENTORNO === "production";
export const urlProduccion = "https://iycslvrfmdrvdsxagpsh.supabase.co";
export const clavePublicable = "sb_publishable_LXLVaU398ALnxmbN6Hnr4Q_FUGl5mBb";
export const disponible = produccion || (
  process.env.NEXT_PUBLIC_SUPABASE_URL === "https://nncvliahfpunxtbeaqgo.supabase.co" &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")
);
export const tabla = (nombre: string) => produccion ? "es_" + nombre : nombre;
