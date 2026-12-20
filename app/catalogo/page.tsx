import type { Metadata } from "next";
import Link from "next/link";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import Products from "../../components/Products";

export const metadata: Metadata = {
  title: "Catálogo de productos personalizados | Estampa Sur",
  description: "Elige tazas, botellas, accesorios y ropa personalizada. Arma tu pedido y cotiza por WhatsApp en Puerto Montt.",
  alternates: { canonical: "/catalogo" },
};

export default function Catalogo() {
  return <div className="bg-white text-slate-900">
    <Header />
    <main id="catalogo" className="mx-auto max-w-6xl px-5 pb-16 pt-7 sm:px-6">
      <Link href="/" className="text-sm font-semibold text-teal-800 hover:underline">← Inicio</Link>
      <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">Catálogo de productos</h1>
      <p className="mt-4 max-w-3xl text-slate-600">Elige tus productos y adjunta tu diseño en el carrito. Fabricamos en 5 días hábiles. Retiro en Puerto Montt o envío por cuenta del cliente.</p>
      <p className="mt-2 text-sm text-slate-600">Imágenes referenciales generadas con IA. Confirma colores y modelos al cotizar.</p>
      <Products />
    </main>
    <Footer />
  </div>;
}
