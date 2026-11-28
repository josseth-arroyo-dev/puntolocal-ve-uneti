import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool } from '../../config/database';
import { loginAsSeededUser } from './testHelper';

describe('Inventario y Kardex (Integración MySQL)', () => {
  let adminToken: string;
  let cajeroToken: string;
  let testProductId: number;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    cajeroToken = cajero.token;

    const catRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    const categoryId = catRes.body.data[0].id as number;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'KARDEX-TEST-01',
        nombre: 'Tijera Escolar Punta Romo',
        category_id: categoryId,
        tipo_precio: 'BCV',
        precio_usd: 1.5,
        stock_actual: 10,
        stock_minimo: 4,
      });
    testProductId = prodRes.body.data.id as number;
  });

  afterAll(async () => {
    await closePool();
  });

  it('bloquea con 403 al rol CAJERO en GET y POST /api/v1/inventory/movements', async () => {
    const getRes = await request(app)
      .get('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(getRes.status).toBe(403);

    const postRes = await request(app)
      .post('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${cajeroToken}`)
      .send({
        product_id: testProductId,
        tipo: 'ENTRADA',
        cantidad: 5,
        motivo: 'Intento cajero',
      });
    expect(postRes.status).toBe(403);
  });

  it('registra ENTRADA y AJUSTE atómicamente actualizando stock y trazabilidad en kardex', async () => {
    const entradaRes = await request(app)
      .post('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        product_id: testProductId,
        tipo: 'ENTRADA',
        cantidad: 15,
        motivo: 'Reposición proveedor principal',
      });

    expect(entradaRes.status).toBe(201);
    expect(entradaRes.body.data).toMatchObject({
      product_id: testProductId,
      tipo: 'ENTRADA',
      cantidad: 15,
      stock_anterior: 10,
      stock_nuevo: 25,
    });

    const ajusteNegRes = await request(app)
      .post('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        product_id: testProductId,
        tipo: 'AJUSTE',
        cantidad: -5,
        motivo: 'Ajuste por merma en conteo físico',
      });

    expect(ajusteNegRes.status).toBe(201);
    expect(ajusteNegRes.body.data).toMatchObject({
      tipo: 'AJUSTE',
      cantidad: -5,
      stock_anterior: 25,
      stock_nuevo: 20,
    });

    const listRes = await request(app)
      .get(`/api/v1/inventory/movements?product_id=${testProductId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    // Stock inicial (10) + Entrada (15) + Ajuste (-5) = 3 movimientos
    expect(listRes.body.data.length).toBe(3);
  });

  it('bloquea con 400 cualquier ajuste negativo que dejaría stock_nuevo < 0', async () => {
    const badAdjust = await request(app)
      .post('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        product_id: testProductId,
        tipo: 'AJUSTE',
        cantidad: -25,
        motivo: 'Ajuste inválido mayor al stock disponible',
      });

    expect(badAdjust.status).toBe(400);
    expect(badAdjust.body.error.code).toBe('STOCK_RESULTANTE_NEGATIVO');

    const prodRes = await request(app)
      .get('/api/v1/products?search=KARDEX-TEST-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(prodRes.body.data[0].stock_actual).toBe(20);
  });
});
