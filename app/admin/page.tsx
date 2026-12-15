export default function AdminPage() {
  const modulos = [
    "Nueva venta",
    "Pedidos pendientes",
    "Historial de ventas",
    "Productos e inventario",
    "Clientes",
    "Gastos y compras",
    "Cierre de caja",
    "Informes y estadísticas",
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <header className="rounded-xl bg-slate-900 p-6 text-white">
          <h1 className="text-3xl font-bold">ESTAMPASUR</h1>
          <p>Sistema administrativo de ventas</p>
          <p className="mt-2 text-sm text-slate-300">
            Versión de pruebas
          </p>
        </header>

        <h2 className="my-6 text-2xl font-bold">
          Resumen diario
        </h2>

        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["Ventas de hoy", "$0"],
            ["Productos vendidos", "0"],
            ["Pagos recibidos", "$0"],
            ["Saldos pendientes", "$0"],
          ].map(([titulo, valor]) => (
            <div key={titulo} className="rounded-xl bg-white p-5 shadow">
              <p className="text-sm text-slate-500">{titulo}</p>
              <p className="mt-2 text-2xl font-bold text-emerald-600">
                {valor}
              </p>
            </div>
          ))}
        </section>

        <h2 className="my-6 text-2xl font-bold">
          Administración
        </h2>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modulos.map((modulo) => (
            <div key={modulo} className="rounded-xl border bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold">{modulo}</h3>
              <p className="mt-2 text-sm text-slate-500">
                Próximamente
              </p>
            </div>
          ))}
        </section>

        <footer className="mt-10 text-center text-sm text-slate-500">
          EstampaSur | Sistema de gestión interna
        </footer>
      </div>
    </main>
  );
}
