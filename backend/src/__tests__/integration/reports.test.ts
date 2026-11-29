import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool } from '../../config/database';
import { getLocalDateString } from '../../utils/saleCalculations';
import { loginAsSeededUser } from './testHelper';

describe('Reportes Operativos y Alcance RBAC (Integración MySQL)', () => {
  let adminToken: string;
  let adminId: number;
  let cajeroToken: string;
  let cajeroId: number;
  let adminSaleId: number;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    adminId = admin.user.id;
    cajeroToken = cajero.token;
    cajeroId = cajero.user.id;

    await request(app)
      .post('/api/v1/exchange-rates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tasa_bs_por_usd: 50.0, fuente: 'BCV_REPORT_TEST' });

    const [catRes, methodsRes] = await Promise.all([
      request(app).get('/api/v1/categories').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/payment-methods').set('Authorization', `Bearer ${adminToken}`),
    ]);
    const categoryId = catRes.body.data[0].id as number;
    const methods = methodsRes.body.data as Array<{ id: number; codigo: string }>;
    const efectivoId = methods.find((m) => m.codigo === 'EFECTIVO_BS')!.id;
    const zelleId = methods.find((m) => m.codigo === 'ZELLE')!.id;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'REP-PROD-01',
        nombre: 'Libreta Reportes Test',
        category_id: categoryId,
        tipo_precio: 'FIJO_BS',
        precio_fijo_bs: 100.0,
        stock_actual: 50,
        stock_minimo: 5,
      });
    const productId = prodRes.body.data.id as number;

    // 1. Venta completada hecha por ADMIN (Bs. 200 pagada con Zelle $4)
    const adminSaleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cliente_nombre: 'Cliente Admin',
        items: [{ product_id: productId, cantidad: 2 }],
        pagos: [{ payment_method_id: zelleId, moneda: 'USD', monto_original: 4, referencia: 'Z123' }],
      });
    adminSaleId = adminSaleRes.body.data.id as number;

    // 2. Venta hecha por CAJERO y luego ANULADA (no debe sumarse en cierre)
    const cajeroAnulada = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        cliente_nombre: 'Cliente Anulada Reporte',
        items: [{ product_id: productId, cantidad: 3 }],
        pagos: [{ payment_method_id: efectivoId, moneda: 'VES', monto_original: 300 }],
      });
    await request(app)
      .post(`/api/v1/sales/${cajeroAnulada.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo_anulacion: 'Exclusión de prueba en reporte diario' });
  });

  afterAll(async () => {
    await closePool();
  });

  it('restringe a CAJERO a sus propias ventas (GET /sales y GET /sales/:id devuelve 403 en venta de ADMIN)', async () => {
    const forbiddenDetail = await request(app)
      .get(`/api/v1/sales/${adminSaleId}`)
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(forbiddenDetail.status).toBe(403);
    expect(forbiddenDetail.body.error.code).toBe('FORBIDDEN');

    const cajeroList = await request(app)
      .get(`/api/v1/sales?user_id=${adminId}`) // aunque envíe otro user_id, se fuerza el suyo
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(cajeroList.status).toBe(200);
    for (const s of cajeroList.body.data as Array<{ user_id: number }>) {
      expect(s.user_id).toBe(cajeroId);
    }
  });

  it('genera cierre diario excluyendo ANULADA, desglosando por método de pago y diferenciando alcance CAJERO vs ADMIN', async () => {
    const today = getLocalDateString();

    const [adminSummary, cajeroSummary] = await Promise.all([
      request(app)
        .get(`/api/v1/reports/daily-summary?fecha=${today}`)
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get(`/api/v1/reports/daily-summary?fecha=${today}&user_id=${adminId}`)
        .set('Authorization', `Bearer ${cajeroToken}`),
    ]);

    expect(adminSummary.status).toBe(200);
    expect(adminSummary.body.data.user_id).toBeNull();
    expect(adminSummary.body.data.cantidad_anuladas).toBeGreaterThanOrEqual(1);
    expect(adminSummary.body.data.total_bs).toBeGreaterThanOrEqual(200);
    expect(Array.isArray(adminSummary.body.data.ventas)).toBe(true);
    expect(adminSummary.body.data.ventas.length).toBe(adminSummary.body.data.cantidad_ventas);
    expect(
      adminSummary.body.data.ventas.some(
        (v: { id: number; estado: string }) => v.id === adminSaleId && v.estado === 'COMPLETADA',
      ),
    ).toBe(true);

    const zelleRow = adminSummary.body.data.por_metodo_pago.find(
      (m: { codigo: string }) => m.codigo === 'ZELLE',
    );
    expect(zelleRow).toBeDefined();
    expect(zelleRow.total_original).toBe(4);
    expect(zelleRow.total_equivalente_bs).toBe(200);

    // El cierre del CAJERO solo incluye sus ventas y nunca la venta Zelle del ADMIN
    expect(cajeroSummary.status).toBe(200);
    expect(cajeroSummary.body.data.user_id).toBe(cajeroId);
    expect(Array.isArray(cajeroSummary.body.data.ventas)).toBe(true);
    expect(
      cajeroSummary.body.data.ventas.some((v: { id: number }) => v.id === adminSaleId),
    ).toBe(false);
    const cajeroZelle = cajeroSummary.body.data.por_metodo_pago.find(
      (m: { codigo: string }) => m.codigo === 'ZELLE',
    );
    expect(cajeroZelle).toBeUndefined();
    expect(cajeroSummary.body.data.total_bs).toBeLessThan(adminSummary.body.data.total_bs);
  });

  it('genera reporte de inventario solo para ADMIN y devuelve 403 para CAJERO', async () => {
    const cajeroInv = await request(app)
      .get('/api/v1/reports/inventory')
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(cajeroInv.status).toBe(403);

    const adminInv = await request(app)
      .get('/api/v1/reports/inventory')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminInv.status).toBe(200);
    expect(adminInv.body.data.tasa_bcv_vigente).toBe(50);
    expect(adminInv.body.data.resumen.total_productos_activos).toBeGreaterThanOrEqual(12);
    expect(adminInv.body.data.resumen.valor_inventario_venta_bs).toBeGreaterThan(0);
    expect(adminInv.body.data.productos_por_reponer.length).toBeGreaterThanOrEqual(3);
  });
});
