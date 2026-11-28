import { CurrencyCode, PriceType } from '../types/domain';
import { calculateProductPrices, round2 } from './pricing';

export const PAYMENT_TOLERANCE_BS = 0.01;

export interface RawCartItem {
  product_id: number;
  cantidad: number;
}

export interface ProductSnapshotSource {
  id: number;
  nombre: string;
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
}

export interface CalculatedSaleLineItem {
  product_id: number;
  producto_nombre_snapshot: string;
  tipo_precio_snapshot: PriceType;
  cantidad: number;
  precio_unitario_bs: number;
  precio_unitario_usd: number;
  subtotal_bs: number;
  subtotal_usd: number;
}

export interface RawSalePayment {
  payment_method_id: number;
  moneda: CurrencyCode;
  monto_original: number;
  referencia?: string | null;
}

export interface CalculatedSalePayment {
  payment_method_id: number;
  moneda: CurrencyCode;
  monto_original: number;
  monto_equivalente_bs: number;
  referencia: string | null;
}

export interface PaymentEvaluation {
  pagos: CalculatedSalePayment[];
  total_pagado_bs: number;
  vuelto_bs: number;
  faltante_bs: number;
  is_sufficient: boolean;
}

/**
 * Consolida ítems con el mismo product_id sumando cantidades y ordena ascendentemente
 * por product_id para evitar deadlocks al ejecutar SELECT ... FOR UPDATE.
 */
export function consolidateSaleItems(items: RawCartItem[]): RawCartItem[] {
  const byProduct = new Map<number, number>();
  for (const item of items) {
    if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
      throw new Error('La cantidad de cada ítem debe ser un entero positivo');
    }
    byProduct.set(item.product_id, (byProduct.get(item.product_id) ?? 0) + item.cantidad);
  }

  return Array.from(byProduct.entries())
    .sort(([a], [b]) => a - b)
    .map(([product_id, cantidad]) => ({ product_id, cantidad }));
}

export function calculateSaleLineItem(
  product: ProductSnapshotSource,
  cantidad: number,
  tasaBcv: number,
): CalculatedSaleLineItem {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new Error('La cantidad debe ser un entero positivo');
  }

  const unitPrices = calculateProductPrices(
    {
      tipo_precio: product.tipo_precio,
      precio_usd: product.precio_usd,
      precio_fijo_bs: product.precio_fijo_bs,
    },
    tasaBcv,
  );

  return {
    product_id: product.id,
    producto_nombre_snapshot: product.nombre,
    tipo_precio_snapshot: product.tipo_precio,
    cantidad,
    precio_unitario_bs: unitPrices.precio_bs,
    precio_unitario_usd: unitPrices.precio_usd_referencia,
    subtotal_bs: round2(cantidad * unitPrices.precio_bs),
    subtotal_usd: round2(cantidad * unitPrices.precio_usd_referencia),
  };
}

/**
 * Precisión #5 del Plan: total_bs = suma de subtotal_bs y total_usd = suma de subtotal_usd
 * para garantizar cuadre exacto línea por línea en el comprobante.
 */
export function calculateSaleTotals(lineItems: CalculatedSaleLineItem[]): {
  total_bs: number;
  total_usd: number;
} {
  const totalBs = round2(lineItems.reduce((acc, item) => acc + item.subtotal_bs, 0));
  const totalUsd = round2(lineItems.reduce((acc, item) => acc + item.subtotal_usd, 0));
  return { total_bs: totalBs, total_usd: totalUsd };
}

/**
 * Evalúa pagos simples o mixtos (VES + USD) según RN-03 con tolerancia de redondeo de 0.01 Bs.
 */
export function calculatePaymentsAndChange(
  rawPayments: RawSalePayment[],
  totalBs: number,
  tasaBcv: number,
): PaymentEvaluation {
  if (!Number.isFinite(tasaBcv) || tasaBcv <= 0) {
    throw new Error('La tasa BCV debe ser mayor a cero');
  }
  if (!Number.isFinite(totalBs) || totalBs < 0) {
    throw new Error('El total en Bs debe ser un monto válido');
  }
  if (rawPayments.length === 0) {
    throw new Error('Debe incluir al menos un pago');
  }

  const pagos: CalculatedSalePayment[] = rawPayments.map((pago) => {
    if (!Number.isFinite(pago.monto_original) || pago.monto_original <= 0) {
      throw new Error('El monto de cada pago debe ser mayor a cero');
    }
    const montoOriginal = round2(pago.monto_original);
    const montoEquivalenteBs =
      pago.moneda === 'VES' ? montoOriginal : round2(montoOriginal * tasaBcv);

    return {
      payment_method_id: pago.payment_method_id,
      moneda: pago.moneda,
      monto_original: montoOriginal,
      monto_equivalente_bs: montoEquivalenteBs,
      referencia: pago.referencia && pago.referencia.trim().length > 0 ? pago.referencia.trim() : null,
    };
  });

  const totalPagadoBs = round2(pagos.reduce((acc, pago) => acc + pago.monto_equivalente_bs, 0));
  const isSufficient = round2(totalPagadoBs + PAYMENT_TOLERANCE_BS) >= round2(totalBs);
  const faltanteBs = isSufficient ? 0 : round2(totalBs - totalPagadoBs);
  const vueltoBs = round2(Math.max(0, totalPagadoBs - totalBs));

  return {
    pagos,
    total_pagado_bs: totalPagadoBs,
    vuelto_bs: vueltoBs,
    faltante_bs: faltanteBs,
    is_sufficient: isSufficient,
  };
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
