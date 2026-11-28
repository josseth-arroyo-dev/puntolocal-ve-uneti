import { PriceType, StockAlertLevel } from '../types/domain';

export interface PriceInput {
  tipo_precio: PriceType;
  precio_usd: number | null;
  precio_fijo_bs: number | null;
}

export interface CalculatedPrices {
  precio_bs: number;
  precio_usd_referencia: number;
}

/**
 * Redondeo financiero determinista a 2 decimales (half-up para montos positivos).
 */
export function round2(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('El valor numérico para redondeo no es finito');
  }
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Calcula precios en Bs y USD según RN-02:
 * - BCV: precio_bs = ROUND(precio_usd * tasa_bcv_vigente, 2)
 * - FIJO_BS: precio_bs = precio_fijo_bs (inalterable), precio_usd_referencia = ROUND(precio_fijo_bs / tasa_bcv_vigente, 2)
 */
export function calculateProductPrices(input: PriceInput, tasaBcv: number): CalculatedPrices {
  if (!Number.isFinite(tasaBcv) || tasaBcv <= 0) {
    throw new Error('La tasa BCV debe ser un número positivo mayor que cero');
  }

  if (input.tipo_precio === 'BCV') {
    if (input.precio_usd === null || !Number.isFinite(input.precio_usd) || input.precio_usd <= 0) {
      throw new Error('Un producto con tipo_precio BCV requiere precio_usd mayor que cero');
    }
    const baseUsd = round2(input.precio_usd);
    return {
      precio_bs: round2(baseUsd * tasaBcv),
      precio_usd_referencia: baseUsd,
    };
  }

  if (
    input.precio_fijo_bs === null ||
    !Number.isFinite(input.precio_fijo_bs) ||
    input.precio_fijo_bs <= 0
  ) {
    throw new Error('Un producto con tipo_precio FIJO_BS requiere precio_fijo_bs mayor que cero');
  }

  const fixedBs = round2(input.precio_fijo_bs);
  return {
    precio_bs: fixedBs,
    precio_usd_referencia: round2(fixedBs / tasaBcv),
  };
}

export function getStockAlertLevel(stockActual: number, stockMinimo: number): StockAlertLevel {
  if (stockActual <= 0) {
    return 'AGOTADO';
  }
  if (stockActual <= stockMinimo) {
    return 'BAJO_STOCK';
  }
  return 'NORMAL';
}
