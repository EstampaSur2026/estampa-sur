import Link from "next/link";
import { whatsappUrl } from "../data/contact";

export default function Header() {
  return (
    <header className="border-b border-gray-100 bg-white">
      <nav aria-label="Navegación principal" className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-6 py-4 text-sm font-semibold sm:justify-between">
        <Link href="/" className="py-2">ESTAMPA SUR</Link>
        <div className="flex flex-wrap justify-center gap-5">
          <Link href="/catalogo" className="py-2">Catálogo</Link>
          <a href="#contacto" className="py-2">Contacto</a>
          <a href={whatsappUrl()} className="rounded-lg bg-green-700 px-4 py-2 text-white">Cotizar</a>
        </div>
      </nav>
    </header>
  );
}
