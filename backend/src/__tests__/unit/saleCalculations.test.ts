import { describe, expect, it } from 'vitest';
import {
  calculatePaymentsAndChange,
  calculateSaleLineItem,
  calculateSaleTotals,
  consolidateSaleItems,
} from '../../utils/saleCalculations';

describe('saleCalculations utils (RN-02, RN-03)', () => {
  it('consolida ítems duplicados sumando cantidades y ordenando por product_id ASC', () => {
    const consolidated = consolidateSaleItems([
      { product_id: 9, cantidad: 1 },
      { product_id: 2, cantidad: 2 },
      { product_id: 9, cantidad: 3 },
    ]);

    expect(consolidated).toEqual([
      { product_id: 2, cantidad: 2 },
      { product_id: 9, cantidad: 4 },
    ]);
  });

  it('calcula totales de carrito mixto (BCV + FIJO_BS) cuadrando línea por línea', () => {
    const tasa = 50.0;
    const lineBcv = calculateSaleLineItem(
      { id: 1, nombre: 'Cuaderno', tipo_precio: 'BCV', precio_usd: 2.5, precio_fijo_bs: null },
      2,
      tasa,
    );
    const lineFijo = calculateSaleLineItem(
      { id: 2, nombre: 'Carpeta', tipo_precio: 'FIJO_BS', precio_usd: null, precio_fijo_bs: 20.0 },
      3,
      tasa,
    );

    expect(lineBcv.subtotal_bs).toBe(250);
    expect(lineBcv.subtotal_usd).toBe(5);
    expect(lineFijo.subtotal_bs).toBe(60);
    expect(lineFijo.subtotal_usd).toBe(1.2);

    const totals = calculateSaleTotals([lineBcv, lineFijo]);
    expect(totals).toEqual({ total_bs: 310, total_usd: 6.2 });
  });

  it('evalúa pagos mixtos VES + USD y calcula vuelto_bs exacto', () => {
    const evaluation = calculatePaymentsAndChange(
      [
        { payment_method_id: 2, moneda: 'VES', monto_original: 150.0, referencia: '884512' },
        { payment_method_id: 4, moneda: 'USD', monto_original: 4.0, referencia: null },
      ],
      310.0,
      50.0,
    );

    expect(evaluation.is_sufficient).toBe(true);
    expect(evaluation.total_pagado_bs).toBe(350);
    expect(evaluation.vuelto_bs).toBe(40);
    expect(evaluation.faltante_bs).toBe(0);
    expect(evaluation.pagos[1].monto_equivalente_bs).toBe(200);
  });

  it('acepta diferencia dentro de tolerancia de redondeo de 0.01 Bs', () => {
    const evaluation = calculatePaymentsAndChange(
      [{ payment_method_id: 1, moneda: 'VES', monto_original: 99.99 }],
      100.0,
      50.0,
    );

    expect(evaluation.is_sufficient).toBe(true);
    expect(evaluation.vuelto_bs).toBe(0);
    expect(evaluation.faltante_bs).toBe(0);
  });

  it('rechaza pago insuficiente cuando el faltante supera 0.01 Bs', () => {
    const evaluation = calculatePaymentsAndChange(
      [{ payment_method_id: 1, moneda: 'VES', monto_original: 99.98 }],
      100.0,
      50.0,
    );

    expect(evaluation.is_sufficient).toBe(false);
    expect(evaluation.faltante_bs).toBe(0.02);
    expect(evaluation.vuelto_bs).toBe(0);
  });
});
