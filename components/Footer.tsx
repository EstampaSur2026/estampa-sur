import Image from "next/image";
import Link from "next/link";
import { whatsappLabel, whatsappUrl } from "../data/contact";

export default function Footer() {
  return (
    <footer id="contacto" className="bg-[#0b1220] text-white">
      <div className="mx-auto max-w-6xl px-6 pt-12 pb-24">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <h3 className="text-2xl font-bold bg-gradient-to-r from-pink-500 via-blue-500 to-green-500 bg-clip-text text-transparent">
              ESTAMPA SUR
            </h3>
            <p className="mt-4 text-sm leading-6 text-gray-300 max-w-sm">
              Productos personalizados con creatividad, dedicación y atención
              cercana para regalos, negocios y emprendimientos en Puerto Montt.
            </p>
          </div>

          <div>
            <h4 className="text-lg font-semibold">Contacto</h4>
            <a href="/whatsapp-qr.png" download className="mt-5 inline-flex flex-col items-start gap-2 underline underline-offset-4">
              <Image src="/whatsapp-qr.png" width={144} height={144} alt="QR para contactar a Estampa Sur por WhatsApp" unoptimized />
              <span>Descargar QR de WhatsApp</span>
            </a>
            <ul className="mt-4 space-y-3 text-sm text-gray-300">
              <li><a className="underline underline-offset-4" href={whatsappUrl()}>WhatsApp: {whatsappLabel}</a></li>
              <li>Al lado del CESFAM Antonio Varas, Puerto Montt, Chile</li>
              <li><a className="break-all underline underline-offset-4" href="mailto:contacto@estampasurpm.cl">contacto@estampasurpm.cl</a></li><li>Consulta nuestros horarios por WhatsApp.</li>
            </ul>
          </div>

          <div>
            <h4 className="text-lg font-semibold">Servicios</h4>
            <ul className="mt-4 space-y-3 text-sm text-gray-300">
              <li>Poleras personalizadas</li>
              <li>Tazones personalizados</li>
              <li>Stickers</li>
              <li>DTF y sublimación</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center gap-2 border-t border-white/10 pt-6 text-center text-sm text-gray-400 sm:flex-row sm:justify-between">
          <span>© 2026 Estampa Sur. Todos los derechos reservados.</span>
          <Link
            href="/admin"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm hover:text-white focus-visible:text-white focus-visible:outline-cyan-300"
          >
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="4" y="10" width="16" height="12" rx="3" />
              <path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v3" />
            </svg>
            Administración
          </Link>
        </div>
      </div>
    </footer>
  );
}
