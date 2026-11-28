import { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool, pool } from '../../config/database';
import { env } from '../../config/env';
import { loginAsSeededUser } from './testHelper';

describe('Ventas POS Atómicas, Pagos Mixtos y Rollback (Integración MySQL)', () => {
  let adminToken: string;
  let cajeroToken: string;
  let bcvProductId: number;
  let fijoProductId: number;
  let pagoMovilId: number;
  let divisaUsdId: number;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    cajeroToken = cajero.token;

    // Fijar tasa conocida 50.0000 para validaciones exactas
    await request(app)
      .post('/api/v1/exchange-rates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tasa_bs_por_usd: 50.0, fuente: 'BCV_POS_TEST' });

    const [catRes, methodsRes] = await Promise.all([
      request(app).get('/api/v1/categories').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/payment-methods').set('Authorization', `Bearer ${adminToken}`),
    ]);
    const categoryId = catRes.body.data[0].id as number;

    const methods = methodsRes.body.data as Array<{ id: number; codigo: string }>;
    pagoMovilId = methods.find((m) => m.codigo === 'PAGO_MOVIL')!.id;
    divisaUsdId = methods.find((m) => m.codigo === 'DIVISA_USD')!.id;

    const [p1, p2] = await Promise.all([
      request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sku: 'POS-BCV-01',
          nombre: 'Resma Prueba POS',
          category_id: categoryId,
          tipo_precio: 'BCV',
          precio_usd: 4.0, // a tasa 50 = Bs. 200.00
          stock_actual: 5,
          stock_minimo: 2,
        }),
      request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sku: 'POS-FIJO-01',
          nombre: 'Carpeta Prueba POS',
          category_id: categoryId,
          tipo_precio: 'FIJO_BS',
          precio_fijo_bs: 50.0, // Bs. 50.00 = $1.00 a tasa 50
          stock_actual: 10,
          stock_minimo: 2,
        }),
    ]);

    bcvProductId = p1.body.data.id as number;
    fijoProductId = p2.body.data.id as number;
  });

  afterAll(async () => {
    await closePool();
  });

  it('registra venta atómica con pagos mixtos VES+USD, descuenta stock, registra kardex y congela tasa ante cambios posteriores', async () => {
    // 2 x POS-BCV-01 (Bs. 400 / $8) + 1 x POS-FIJO-01 (Bs. 50 / $1) = Total Bs. 450 / $9
    // Pagos: Bs. 200 Pago Móvil + $6 Divisa USD (Bs. 300) = Bs. 500 -> Vuelto Bs. 50
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        cliente_nombre: 'María Pérez',
        cliente_documento: 'V-18500123',
        items: [
          { product_id: bcvProductId, cantidad: 1 },
          { product_id: bcvProductId, cantidad: 1 }, // repetido -> consolidado a 2
          { product_id: fijoProductId, cantidad: 1 },
        ],
        pagos: [
          { payment_method_id: pagoMovilId, moneda: 'VES', monto_original: 200, referencia: '998877' },
          { payment_method_id: divisaUsdId, moneda: 'USD', monto_original: 6, referencia: null },
        ],
      });

    expect(saleRes.status).toBe(201);
    const sale = saleRes.body.data;
    expect(sale.numero_comprobante).toMatch(/^NV-\d{4}-\d{6}$/);
    expect(sale.tasa_bcv_aplicada).toBe(50);
    expect(sale.total_bs).toBe(450);
    expect(sale.total_usd).toBe(9);
    expect(sale.vuelto_bs).toBe(50);
    expect(sale.estado).toBe('COMPLETADA');
    expect(sale.items).toHaveLength(2);
    expect(sale.pagos).toHaveLength(2);
    expect(sale.comercio).toEqual({
      nombre: env.STORE_NAME,
      rif: env.STORE_RIF,
      direccion: env.STORE_ADDRESS,
      telefono: env.STORE_PHONE,
    });

    // Verificar descuento real de stock y kardex SALIDA_VENTA
    const [stockRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, stock_actual FROM products WHERE id IN (?, ?) ORDER BY id ASC',
      [bcvProductId, fijoProductId],
    );
    const bcvStock = stockRows.find((r) => Number(r.id) === bcvProductId)!;
    const fijoStock = stockRows.find((r) => Number(r.id) === fijoProductId)!;
    expect(Number(bcvStock.stock_actual)).toBe(3); // 5 - 2
    expect(Number(fijoStock.stock_actual)).toBe(9); // 10 - 1

    const [kardexRows] = await pool.execute<RowDataPacket[]>(
      `SELECT product_id, tipo, cantidad, stock_anterior, stock_nuevo
       FROM inventory_movements
       WHERE referencia_id = ? AND tipo = 'SALIDA_VENTA'`,
      [sale.id],
    );
    expect(kardexRows).toHaveLength(2);
    expect(kardexRows.find((r) => Number(r.product_id) === bcvProductId)).toMatchObject({
      cantidad: -2,
      stock_anterior: 5,
      stock_nuevo: 3,
    });

    // Cambiar tasa BCV a 80.0000 y verificar congelamiento histórico (KPI-04)
    await request(app)
      .post('/api/v1/exchange-rates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tasa_bs_por_usd: 80.0, fuente: 'BCV_POST_SALE' });

    const detailAfterRateChange = await request(app)
      .get(`/api/v1/sales/${sale.id}`)
      .set('Authorization', `Bearer ${cajeroToken}`);

    expect(detailAfterRateChange.status).toBe(200);
    expect(detailAfterRateChange.body.data.tasa_bcv_aplicada).toBe(50);
    expect(detailAfterRateChange.body.data.total_bs).toBe(450);
    expect(detailAfterRateChange.body.data.total_usd).toBe(9);
  });

  it('rechaza con 409 STOCK_INSUFICIENTE y aplica ROLLBACK íntegro sin alterar ventas ni stock', async () => {
    const [[salesBefore]] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM sales');
    const [[movsBefore]] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM inventory_movements',
    );

    // bcvProductId tiene stock = 3; intentamos vender 4 junto a fijoProductId (stock 9)
    const failRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        cliente_nombre: 'Cliente Sin Stock',
        items: [
          { product_id: fijoProductId, cantidad: 2 },
          { product_id: bcvProductId, cantidad: 4 },
        ],
        pagos: [{ payment_method_id: divisaUsdId, moneda: 'USD', monto_original: 100 }],
      });

    expect(failRes.status).toBe(409);
    expect(failRes.body.error.code).toBe('STOCK_INSUFICIENTE');

    const [[salesAfter]] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM sales');
    const [[movsAfter]] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM inventory_movements',
    );
    const [stockRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, stock_actual FROM products WHERE id IN (?, ?)',
      [bcvProductId, fijoProductId],
    );

    expect(Number(salesAfter.total)).toBe(Number(salesBefore.total));
    expect(Number(movsAfter.total)).toBe(Number(movsBefore.total));
    expect(Number(stockRows.find((r) => Number(r.id) === bcvProductId)!.stock_actual)).toBe(3);
    expect(Number(stockRows.find((r) => Number(r.id) === fijoProductId)!.stock_actual)).toBe(9);
  });

  it('rechaza moneda inconsistente con el método de pago y pago insuficiente con 400', async () => {
    const badCurrency = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        items: [{ product_id: fijoProductId, cantidad: 1 }],
        pagos: [{ payment_method_id: pagoMovilId, moneda: 'USD', monto_original: 5 }],
      });
    expect(badCurrency.status).toBe(400);
    expect(badCurrency.body.error.code).toBe('MONEDA_METODO_INCONSISTENTE');

    const insufficientPay = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        items: [{ product_id: fijoProductId, cantidad: 1 }], // Bs. 50
        pagos: [{ payment_method_id: pagoMovilId, moneda: 'VES', monto_original: 20 }],
      });
    expect(insufficientPay.status).toBe(400);
    expect(insufficientPay.body.error.code).toBe('PAGO_INSUFICIENTE');
  });
});
