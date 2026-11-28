import { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool, pool } from '../../config/database';
import { loginAsSeededUser } from './testHelper';

describe('Anulación de Ventas y Reintegro de Stock (Integración MySQL)', () => {
  let adminToken: string;
  let cajeroToken: string;
  let productId: number;
  let saleId: number;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    cajeroToken = cajero.token;

    const [catRes, methodsRes] = await Promise.all([
      request(app).get('/api/v1/categories').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/payment-methods').set('Authorization', `Bearer ${adminToken}`),
    ]);
    const categoryId = catRes.body.data[0].id as number;
    const efectivoId = (methodsRes.body.data as Array<{ id: number; codigo: string }>).find(
      (m) => m.codigo === 'EFECTIVO_BS',
    )!.id;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'CANCEL-TEST-01',
        nombre: 'Borrador Nata Blanco',
        category_id: categoryId,
        tipo_precio: 'FIJO_BS',
        precio_fijo_bs: 30.0,
        stock_actual: 20,
        stock_minimo: 5,
      });
    productId = prodRes.body.data.id as number;

    // Registrar una venta de 4 unidades (stock baja 20 -> 16)
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        cliente_nombre: 'Cliente Anulación',
        items: [{ product_id: productId, cantidad: 4 }],
        pagos: [{ payment_method_id: efectivoId, moneda: 'VES', monto_original: 120 }],
      });
    saleId = saleRes.body.data.id as number;
  });

  afterAll(async () => {
    await closePool();
  });

  it('bloquea con 403 al rol CAJERO al intentar anular una venta', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/${saleId}/cancel`)
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({ motivo_anulacion: 'Intento no autorizado por cajero' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('permite a ADMIN anular atómicamente, reintegrar stock + kardex ANULACION_VENTA y rechaza doble anulación (409)', async () => {
    const cancelRes = await request(app)
      .post(`/api/v1/sales/${saleId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo_anulacion: 'Error de digitación en mostrador' });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.estado).toBe('ANULADA');
    expect(cancelRes.body.data.motivo_anulacion).toBe('Error de digitación en mostrador');
    expect(cancelRes.body.data.anulada_por).toBeTruthy();
    expect(cancelRes.body.data.anulada_at).toBeTruthy();

    // Verificar reintegro exacto de stock (16 -> 20)
    const [[prodRow]] = await pool.execute<RowDataPacket[]>(
      'SELECT stock_actual FROM products WHERE id = ?',
      [productId],
    );
    expect(Number(prodRow.stock_actual)).toBe(20);

    // Verificar movimiento ANULACION_VENTA en kardex
    const [kardexRows] = await pool.execute<RowDataPacket[]>(
      `SELECT tipo, cantidad, stock_anterior, stock_nuevo
       FROM inventory_movements
       WHERE referencia_id = ? AND tipo = 'ANULACION_VENTA'`,
      [saleId],
    );
    expect(kardexRows).toHaveLength(1);
    expect(kardexRows[0]).toMatchObject({
      tipo: 'ANULACION_VENTA',
      cantidad: 4,
      stock_anterior: 16,
      stock_nuevo: 20,
    });

    // Doble anulación -> 409 Conflict
    const secondCancel = await request(app)
      .post(`/api/v1/sales/${saleId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo_anulacion: 'Segundo intento de anulación' });

    expect(secondCancel.status).toBe(409);
    expect(secondCancel.body.error.code).toBe('VENTA_YA_ANULADA');
  });
});
