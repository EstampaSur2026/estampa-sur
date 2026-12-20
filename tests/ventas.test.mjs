import test from "node:test";
import assert from "node:assert/strict";
import { abonar, saldo, total, validar } from "../app/admin/ventas.ts";

const venta = { id: "1", fecha: "2026-12-19", producto: "Polera", cantidad: 2, precio: 12000, pagado: 4000 };

test("calcula los saldos en pesos y permite completar el pago", () => {
  assert.equal(total(validar(venta)), 24000);
  const parcial = abonar(venta, 5000);
  assert.equal(saldo(parcial), 15000);
  assert.equal(saldo(abonar(parcial, 15000)), 0);
  assert.equal(saldo(venta), 20000);
});

test("rechaza sobrepagos y montos inválidos", () => {
  for (const monto of [0, -1, 1.5, 20001, NaN]) assert.throws(() => abonar(venta, monto));
  for (const cambio of [{cantidad:0}, {producto:" "}, {pagado:25000}, {precio:-1}]) {
    assert.throws(() => validar({...venta, ...cambio}));
  }
});
