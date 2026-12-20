import { disponible, produccion, urlProduccion, clavePublicable } from "./entorno";

export function getSupabaseConfig() {
  if (!disponible) throw new Error("Entorno sin configurar.");
  if (produccion) return {url:urlProduccion,key:clavePublicable};
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !key) {
    throw new Error("Falta configurar Supabase en .env.local. Consulta .env.example.");
  }
  if (!key.startsWith("sb_publishable_")) {
    throw new Error("Usa la clave publicable de Supabase (sb_publishable_...).");
  }
  return { url, key };
}
