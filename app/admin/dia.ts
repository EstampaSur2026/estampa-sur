"use client";

import { useSyncExternalStore } from "react";

const calendario = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" });
const hoy = () => calendario.format(new Date());

function observar(actualizar: () => void) {
  const reloj = window.setInterval(actualizar, 30000);
  window.addEventListener("focus", actualizar);
  return () => {
    window.clearInterval(reloj);
    window.removeEventListener("focus", actualizar);
  };
}

export function useDiaChile() {
  return useSyncExternalStore(observar, hoy, hoy);
}
