import Image from "next/image";
import { whatsappUrl } from "../data/contact";
import Header from "../components/Header";
import ProductImage from "../components/ProductImage";
import { products } from "../data/products";
import WhatsAppButton from "../components/WhatsAppButton";
import Footer from "../components/Footer";

export default function Home() {
  return (
    <main id="inicio" className="bg-white text-gray-900">
      <Header />
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-orange-50 to-cyan-50">
        <div className="mx-auto flex min-h-[calc(100vh-73px)] max-w-6xl flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-6 inline-flex rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm">
            Diseños únicos para regalos, negocios y emprendimientos
          </div>
          
          <Image src="/estampasur-logo.png" alt="EstampaSur: productos personalizados" width={1254} height={1254} sizes="(max-width: 640px) 240px, 320px" preload className="mb-8 h-auto w-60 rounded-2xl sm:w-80" />
          <h1 className="w-full max-w-4xl break-words text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight md:text-7xl">
            Personalizamos tus{" "}
            <span className="bg-gradient-to-r from-pink-500 via-cyan-500 to-green-500 bg-clip-text text-transparent">
              ideas
            </span>
          </h1>

          <p className="mt-6 max-w-2xl text-lg leading-8 text-gray-600 md:text-xl">
            Poleras, tazones, stickers, DTF y productos personalizados con un
            estilo creativo, atención cercana y soluciones a medida en Puerto
            Montt.
          </p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row">
            <a
              href="/catalogo"
              className="rounded-xl bg-black px-7 py-3 text-white shadow-md transition hover:scale-105 hover:bg-gray-800"
            >
              Ver Catálogo
            </a>

            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-green-700 px-7 py-3 font-medium text-white shadow-md transition hover:scale-105 hover:bg-green-800"
            >
              Hablar por WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* SERVICIOS */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center">
          <h2 className="text-3xl font-bold md:text-4xl">Productos Personalizados</h2>
          <p className="mt-3 text-gray-600">
            Productos personalizados con colores, identidad y creatividad.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-pink-100 bg-pink-50 p-6 shadow-sm">
            <div className="text-3xl">👕</div>
            <h3 className="mt-4 text-xl font-semibold">Poleras</h3>
            <p className="mt-2 text-gray-600">
              Diseños personalizados para uso personal, regalos o negocios.
            </p>
          </div>

          <div className="rounded-2xl border border-cyan-100 bg-cyan-50 p-6 shadow-sm">
            <div className="text-3xl">☕</div>
            <h3 className="mt-4 text-xl font-semibold">Tazones</h3>
            <p className="mt-2 text-gray-600">
              Ideas originales para fechas especiales, emprendimientos y
              recuerdos.
            </p>
          </div>

          <div className="rounded-2xl border border-green-100 bg-green-50 p-6 shadow-sm">
            <div className="text-3xl">🎨</div>
            <h3 className="mt-4 text-xl font-semibold">DTF y sublimación</h3>
            <p className="mt-2 text-gray-600">
              Soluciones versátiles para estampar con buen acabado y gran
              presencia visual.
            </p>
          </div>

          <div className="rounded-2xl border border-orange-100 bg-orange-50 p-6 shadow-sm">
            <div className="text-3xl">🏷️</div>
            <h3 className="mt-4 text-xl font-semibold">Stickers y más</h3>
            <p className="mt-2 text-gray-600">
              Opciones creativas para personalizar productos, empaques y
              detalles especiales.
            </p>
          </div>
        </div>
      </section>

      {/* CATÁLOGO */}
      <section id="catalogo" className="bg-gray-50 py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold md:text-4xl">
              Productos destacados
            </h2>
            <p className="mt-3 text-gray-600">
              Ejemplos de personalización con imágenes referenciales generadas con IA.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1,12,10,24].map(n => {
              const product = products.find(p=>p.id==="producto-"+n)!;
              return <a key={product.id} href={"/catalogo#"+product.id} className="overflow-hidden rounded-2xl bg-white shadow-sm hover:shadow-md">
                <ProductImage id={product.id} title={product.title}/>
                <h3 className="p-4 font-bold">{product.title}</h3>
              </a>;
            })}
          </div>
          <div className="mt-8 text-center">
            <a href="/catalogo" className="inline-block rounded-xl bg-slate-900 px-6 py-3 font-bold text-white">Ver catálogo completo →</a>
          </div>
        </div>
      </section>

      {/* POR QUÉ ELEGIRNOS */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-3xl font-bold md:text-4xl">
              ¿Por qué elegir Estampa Sur?
            </h2>
            <p className="mt-4 text-gray-600">
              Combinamos creatividad, atención personalizada y productos que
              ayudan a dar vida a tus ideas.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border p-5 shadow-sm">
              <h3 className="font-semibold">Atención cercana</h3>
              <p className="mt-2 text-sm text-gray-600">
                Te orientamos según lo que necesitas y el tipo de producto.
              </p>
            </div>

            <div className="rounded-2xl border p-5 shadow-sm">
              <h3 className="font-semibold">Diseños personalizados</h3>
              <p className="mt-2 text-sm text-gray-600">
                Cada pedido puede adaptarse a tu idea, marca o estilo.
              </p>
            </div>

            <div className="rounded-2xl border p-5 shadow-sm">
              <h3 className="font-semibold">Variedad de productos</h3>
              <p className="mt-2 text-sm text-gray-600">
                Desde regalos hasta productos para negocios y eventos.
              </p>
            </div>

            <div className="rounded-2xl border p-5 shadow-sm">
              <h3 className="font-semibold">En Puerto Montt</h3>
              <p className="mt-2 text-sm text-gray-600">
                Presencia local para una atención más directa y confiable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="bg-black py-16 text-white">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <h2 className="text-3xl font-bold md:text-4xl">
            ¿Tienes una idea? Nosotros la hacemos realidad
          </h2>
          <p className="mt-4 text-gray-300">
            Escríbenos por WhatsApp y conversemos sobre tu diseño, regalo o
            pedido personalizado.
          </p>

          <a
            href={whatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block rounded-xl bg-green-700 px-8 py-3 font-medium text-white transition hover:bg-green-800"
          >
            Solicitar información
          </a>
        </div>
      </section>
      <WhatsAppButton />
      <Footer />
    </main>
  );
}