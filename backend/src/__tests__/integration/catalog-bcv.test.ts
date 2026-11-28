import { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool, pool } from '../../config/database';
import { loginAsSeededUser } from './testHelper';

describe('Tasa BCV, Catálogo Híbrido, Alertas y Kardex Inicial (Integración MySQL)', () => {
  let adminToken: string;
  let cajeroToken: string;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    cajeroToken = cajero.token;
  });

  afterAll(async () => {
    await closePool();
  });

  it('lista métodos de pago, categorías, tasa vigente y alertas iniciales de stock', async () => {
    const [methodsRes, categoriesRes, rateRes, alertsRes] = await Promise.all([
      request(app).get('/api/v1/payment-methods').set('Authorization', `Bearer ${cajeroToken}`),
      request(app).get('/api/v1/categories').set('Authorization', `Bearer ${cajeroToken}`),
      request(app)
        .get('/api/v1/exchange-rates/current')
        .set('Authorization', `Bearer ${cajeroToken}`),
      request(app).get('/api/v1/products/alerts').set('Authorization', `Bearer ${cajeroToken}`),
    ]);

    expect(methodsRes.status).toBe(200);
    expect(methodsRes.body.data.length).toBeGreaterThanOrEqual(6);

    expect(categoriesRes.status).toBe(200);
    expect(categoriesRes.body.data.length).toBeGreaterThanOrEqual(4);

    expect(rateRes.status).toBe(200);
    expect(rateRes.body.data.vigente).toBe(true);
    expect(rateRes.body.data.tasa_bs_por_usd).toBeGreaterThan(0);

    expect(alertsRes.status).toBe(200);
    expect(alertsRes.body.data.length).toBeGreaterThanOrEqual(3);
    const niveles = alertsRes.body.data.map((p: { nivel_alerta: string }) => p.nivel_alerta);
    expect(niveles).toContain('AGOTADO');
    expect(niveles).toContain('BAJO_STOCK');
  });

  it('crea producto BCV con stock inicial registrando ENTRADA en kardex y rechaza SKU duplicado (409)', async () => {
    const catRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    const categoryId = catRes.body.data[0].id as number;

    const createBcv = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'TEST-BCV-001',
        nombre: 'Calculadora Científica Básica',
        descripcion: 'Producto de prueba BCV',
        category_id: categoryId,
        tipo_precio: 'BCV',
        precio_usd: 10.0,
        costo_usd: 6.5,
        stock_actual: 12,
        stock_minimo: 3,
      });

    expect(createBcv.status).toBe(201);
    const createdProduct = createBcv.body.data;
    expect(createdProduct.sku).toBe('TEST-BCV-001');
    expect(createdProduct.stock_actual).toBe(12);

    // Verificar registro automático de ENTRADA en inventory_movements
    const [kardexRows] = await pool.execute<RowDataPacket[]>(
      `SELECT tipo, cantidad, stock_anterior, stock_nuevo, motivo
       FROM inventory_movements
       WHERE product_id = ?`,
      [createdProduct.id],
    );
    expect(kardexRows).toHaveLength(1);
    expect(kardexRows[0]).toMatchObject({
      tipo: 'ENTRADA',
      cantidad: 12,
      stock_anterior: 0,
      stock_nuevo: 12,
    });

    // SKU duplicado -> 409 Conflict
    const dupSku = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'TEST-BCV-001',
        nombre: 'Duplicado',
        category_id: categoryId,
        tipo_precio: 'BCV',
        precio_usd: 5.0,
      });
    expect(dupSku.status).toBe(409);
    expect(dupSku.body.error.code).toBe('SKU_DUPLICADO');

    // Precio inválido <= 0 -> 400 Bad Request
    const badPrice = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'TEST-BAD-PRICE',
        nombre: 'Precio cero',
        category_id: categoryId,
        tipo_precio: 'BCV',
        precio_usd: 0,
      });
    expect(badPrice.status).toBe(400);
    expect(badPrice.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('actualiza la tasa BCV atómicamente recalculando productos BCV sin alterar FIJO_BS', async () => {
    const catRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    const categoryId = catRes.body.data[0].id as number;

    const createFijo = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'TEST-FIJO-001',
        nombre: 'Plastificado Carta',
        category_id: categoryId,
        tipo_precio: 'FIJO_BS',
        precio_fijo_bs: 75.0,
        stock_actual: 50,
        stock_minimo: 10,
      });
    expect(createFijo.status).toBe(201);

    // Registrar nueva tasa BCV = 60.0000
    const newRateRes = await request(app)
      .post('/api/v1/exchange-rates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tasa_bs_por_usd: 60.0, fuente: 'BCV_TEST' });

    expect(newRateRes.status).toBe(201);
    expect(newRateRes.body.data.tasa_bs_por_usd).toBe(60);
    expect(newRateRes.body.data.vigente).toBe(true);

    // Verificar que solo existe 1 tasa vigente en BD
    const [activeRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM exchange_rates WHERE vigente = 1',
    );
    expect(Number(activeRows[0].total)).toBe(1);

    // Consultar catálogo y validar recálculo BCV vs preservación FIJO_BS
    const listRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(listRes.status).toBe(200);

    const bcvProduct = listRes.body.data.find(
      (p: { sku: string }) => p.sku === 'TEST-BCV-001',
    );
    const fijoProduct = listRes.body.data.find(
      (p: { sku: string }) => p.sku === 'TEST-FIJO-001',
    );

    expect(bcvProduct.precio_bs).toBe(600); // 10.00 USD * 60.0000
    expect(bcvProduct.precio_usd_referencia).toBe(10);

    expect(fijoProduct.precio_bs).toBe(75); // FIJO_BS inalterable
    expect(fijoProduct.precio_usd_referencia).toBe(1.25); // 75 / 60
  });

  it('PUT /api/v1/products/:id edita metadatos/precio/stock_minimo sin alterar stock_actual', async () => {
    const listRes = await request(app)
      .get('/api/v1/products?search=TEST-BCV-001')
      .set('Authorization', `Bearer ${adminToken}`);
    const target = listRes.body.data[0];

    const putRes = await request(app)
      .put(`/api/v1/products/${target.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: target.sku,
        nombre: 'Calculadora Científica Pro',
        descripcion: 'Actualizada en test',
        category_id: target.category_id,
        tipo_precio: 'BCV',
        precio_usd: 12.5,
        costo_usd: 7.0,
        stock_minimo: 15,
        stock_actual: 999, // debe ignorarse; stock solo cambia vía kardex/ventas
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.data.nombre).toBe('Calculadora Científica Pro');
    expect(putRes.body.data.stock_actual).toBe(12); // intacto
    expect(putRes.body.data.stock_minimo).toBe(15);
    expect(putRes.body.data.nivel_alerta).toBe('BAJO_STOCK');
  });
});
