export type Venta = {
  id: string;
  fecha: string;
  producto: string;
  producto_id?: string | null;
  costo_unitario?: number | null;
  cliente_id?: string | null;
  cliente?: string | null;
  cantidad: number;
  precio: number;
  pagado: number;
};

export const total = (v: Venta) => v.cantidad * v.precio;
export const saldo = (v: Venta) => total(v) - v.pagado;

export function validar(v: Venta) {
  if (!v.producto.trim() || ![v.precio, v.cantidad, v.pagado, total(v)].every(Number.isSafeInteger)
      || v.precio <= 0 || v.cantidad <= 0 || v.pagado < 0 || saldo(v) < 0) {
    throw new Error("Revisa producto, cantidad y precio. El pago debe estar entre cero y el total.");
  }
  return v;
}

export function abonar(v: Venta, monto: number) {
  if (!Number.isSafeInteger(monto) || monto <= 0 || monto > saldo(v)) {
    throw new Error("El abono debe ser positivo y no superar el saldo.");
  }
  return validar({ ...v, pagado: v.pagado + monto });
}
