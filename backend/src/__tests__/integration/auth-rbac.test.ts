import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool } from '../../config/database';
import { env } from '../../config/env';
import { loginAsSeededUser } from './testHelper';

describe('Auth JWT & RBAC (Integración MySQL)', () => {
  let adminToken: string;
  let adminId: number;
  let cajeroToken: string;

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    adminId = admin.user.id;
    cajeroToken = cajero.token;
  });

  afterAll(async () => {
    await closePool();
  });

  it('permite login válido y consultar GET /api/v1/auth/me con Bearer JWT', async () => {
    const meAdmin = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(meAdmin.status).toBe(200);
    expect(meAdmin.body.ok).toBe(true);
    expect(meAdmin.body.data.user.rol).toBe('ADMIN');

    const meCajero = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${cajeroToken}`);

    expect(meCajero.status).toBe(200);
    expect(meCajero.body.data.user.rol).toBe('CAJERO');
  });

  it('rechaza credenciales inválidas y solicitudes sin token con 401', async () => {
    const badPass = await request(app).post('/api/v1/auth/login').send({
      username: env.SEED_ADMIN_USERNAME,
      password: 'clave_incorrecta_xyz',
    });
    expect(badPass.status).toBe(401);
    expect(badPass.body.ok).toBe(false);

    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);
    expect(noToken.body.ok).toBe(false);
  });

  it('bloquea con 403 Forbidden al rol CAJERO en todos los endpoints exclusivos de ADMIN', async () => {
    const responses = await Promise.all([
      request(app).get('/api/v1/users').set('Authorization', `Bearer ${cajeroToken}`),
      request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ nombre: 'Prueba', username: 'cajero_try', password: 'Password123!', rol: 'CAJERO' }),
      request(app)
        .patch(`/api/v1/users/${adminId}/status`)
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ activo: false }),
      request(app)
        .post('/api/v1/exchange-rates')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ tasa_bs_por_usd: 50.0 }),
      request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ nombre: 'No Autorizada' }),
      request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({
          sku: 'NO-AUTH-01',
          nombre: 'Producto no autorizado',
          category_id: 1,
          tipo_precio: 'BCV',
          precio_usd: 1.5,
        }),
      request(app)
        .put('/api/v1/products/1')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({
          sku: 'PAP-RESMA-CARTA',
          nombre: 'Intento',
          category_id: 1,
          tipo_precio: 'BCV',
          precio_usd: 1.5,
          stock_minimo: 5,
        }),
      request(app)
        .patch('/api/v1/products/1/status')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ activo: false }),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.ok).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('impide auto-desactivación del ADMIN y rechaza con 401 a usuarios inactivos', async () => {
    // 1. Auto-desactivación bloqueada (400)
    const selfDisable = await request(app)
      .patch(`/api/v1/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ activo: false });

    expect(selfDisable.status).toBe(400);
    expect(selfDisable.body.error.code).toBe('SELF_DEACTIVATION_FORBIDDEN');

    // 2. Crear usuario temporal, autenticarlo, desactivarlo y verificar 401
    const tempPassword = 'TempUser2026!';
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Cajero Temporal Test',
        username: 'cajero_temp_test',
        password: tempPassword,
        rol: 'CAJERO',
      });
    expect(createRes.status).toBe(201);
    const tempUserId = createRes.body.data.id as number;

    const loginTemp = await request(app).post('/api/v1/auth/login').send({
      username: 'cajero_temp_test',
      password: tempPassword,
    });
    expect(loginTemp.status).toBe(200);
    const tempToken = loginTemp.body.data.token as string;

    // Desactivar usuario temporal
    const disableRes = await request(app)
      .patch(`/api/v1/users/${tempUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ activo: false });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.activo).toBe(false);

    // Nuevo login rechazado con 401
    const loginAfterDisable = await request(app).post('/api/v1/auth/login').send({
      username: 'cajero_temp_test',
      password: tempPassword,
    });
    expect(loginAfterDisable.status).toBe(401);
    expect(loginAfterDisable.body.error.code).toBe('USUARIO_INACTIVO');

    // Token previo también queda rechazado con 401
    const meAfterDisable = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(meAfterDisable.status).toBe(401);
  });
});
