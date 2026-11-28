import { describe, expect, it } from 'vitest';
import { calculateProductPrices, getStockAlertLevel, round2 } from '../../utils/pricing';

describe('pricing utils (RN-02)', () => {
  it('redondea valores financieros correctamente a 2 decimales', () => {
    expect(round2(91)).toBe(91);
    expect(round2(1.005)).toBe(1.01);
    expect(round2(45.554)).toBe(45.55);
    expect(round2(45.555)).toBe(45.56);
    expect(round2(-0)).toBe(0);
  });

  it('calcula precio_bs = ROUND(precio_usd * tasa, 2) para productos BCV', () => {
    const result = calculateProductPrices(
      { tipo_precio: 'BCV', precio_usd: 2.0, precio_fijo_bs: null },
      45.5,
    );
    expect(result).toEqual({
      precio_bs: 91,
      precio_usd_referencia: 2,
    });

    const fractional = calculateProductPrices(
      { tipo_precio: 'BCV', precio_usd: 1.85, precio_fijo_bs: null },
      47.3333,
    );
    expect(fractional).toEqual({
      precio_bs: 87.57,
      precio_usd_referencia: 1.85,
    });
  });

  it('preserva precio_bs exacto en productos FIJO_BS aunque cambie la tasa BCV', () => {
    const rateA = calculateProductPrices(
      { tipo_precio: 'FIJO_BS', precio_usd: null, precio_fijo_bs: 50.0 },
      45.5,
    );
    const rateB = calculateProductPrices(
      { tipo_precio: 'FIJO_BS', precio_usd: null, precio_fijo_bs: 50.0 },
      62.75,
    );

    expect(rateA.precio_bs).toBe(50);
    expect(rateB.precio_bs).toBe(50);
    expect(rateA.precio_usd_referencia).toBe(1.1);
    expect(rateB.precio_usd_referencia).toBe(0.8);
  });

  it('lanza error si la tasa BCV o el precio base son inválidos', () => {
    expect(() =>
      calculateProductPrices({ tipo_precio: 'BCV', precio_usd: 2, precio_fijo_bs: null }, 0),
    ).toThrow();
    expect(() =>
      calculateProductPrices({ tipo_precio: 'BCV', precio_usd: 0, precio_fijo_bs: null }, 45.5),
    ).toThrow();
    expect(() =>
      calculateProductPrices({ tipo_precio: 'FIJO_BS', precio_usd: null, precio_fijo_bs: -10 }, 45.5),
    ).toThrow();
  });

  it('clasifica correctamente el nivel de alerta de stock', () => {
    expect(getStockAlertLevel(0, 5)).toBe('AGOTADO');
    expect(getStockAlertLevel(5, 5)).toBe('BAJO_STOCK');
    expect(getStockAlertLevel(3, 5)).toBe('BAJO_STOCK');
    expect(getStockAlertLevel(6, 5)).toBe('NORMAL');
  });
});
