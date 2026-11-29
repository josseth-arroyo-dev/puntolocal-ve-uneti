import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool } from '../../config/database';
import { loginAsSeededUser } from './testHelper';

describe('CRUD Edición Usuarios, Categorías y Sync BCV (Integración MySQL)', () => {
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

  it('bloquea con 403 al rol CAJERO en PUT /users/:id, PUT/PATCH /categories/:id y POST /exchange-rates/sync', async () => {
    const responses = await Promise.all([
      request(app)
        .put(`/api/v1/users/${adminId}`)
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ nombre: 'Hack', username: 'admin', rol: 'ADMIN' }),
      request(app)
        .put('/api/v1/categories/1')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ nombre: 'Editada Cajero' }),
      request(app)
        .patch('/api/v1/categories/1/status')
        .set('Authorization', `Bearer ${cajeroToken}`)
        .send({ activo: false }),
      request(app)
        .post('/api/v1/exchange-rates/sync')
        .set('Authorization', `Bearer ${cajeroToken}`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('PUT /api/v1/users/:id edita usuario, re-hashea password opcional, impide auto-degradación (400) y duplicado (409)', async () => {
    // 1. Impedir que el ADMIN se degrade a sí mismo a CAJERO
    const selfDowngrade = await request(app)
      .put(`/api/v1/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Admin', username: 'admin', rol: 'CAJERO' });
    expect(selfDowngrade.status).toBe(400);
    expect(selfDowngrade.body.error.code).toBe('SELF_ROLE_DOWNGRADE_FORBIDDEN');

    // 2. Crear usuario temporal para editarlo
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Vendedor Inicial',
        username: 'vendedor_edit_test',
        password: 'OldPassword123!',
        rol: 'CAJERO',
      });
    expect(createRes.status).toBe(201);
    const userId = createRes.body.data.id as number;

    // 3. Editar nombre, rol y cambiar contraseña
    const updateRes = await request(app)
      .put(`/api/v1/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Vendedor Actualizado',
        username: 'vendedor_edit_ok',
        rol: 'ADMIN',
        password: 'NewPassword456!',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toMatchObject({
      id: userId,
      nombre: 'Vendedor Actualizado',
      username: 'vendedor_edit_ok',
      rol: 'ADMIN',
    });

    // Verificar que la nueva contraseña funciona al iniciar sesión
    const loginNew = await request(app).post('/api/v1/auth/login').send({
      username: 'vendedor_edit_ok',
      password: 'NewPassword456!',
    });
    expect(loginNew.status).toBe(200);

    // 4. Duplicado de username existente -> 409 Conflict
    const dupRes = await request(app)
      .put(`/api/v1/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Choque Username',
        username: 'admin',
        rol: 'CAJERO',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('USERNAME_DUPLICADO');
  });

  it('Categorías: lista con total_productos e includeInactive, edita nombre (PUT + 409) y cambia estado (PATCH)', async () => {
    const createRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Tecnología Escolar Test' });
    expect(createRes.status).toBe(201);
    const catId = createRes.body.data.id as number;
    expect(createRes.body.data.total_productos).toBe(0);

    // Editar nombre
    const putRes = await request(app)
      .put(`/api/v1/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Accesorios Escolares Test' });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.nombre).toBe('Accesorios Escolares Test');

    // Duplicado -> 409
    const dupRes = await request(app)
      .put(`/api/v1/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Escritura' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CATEGORIA_DUPLICADA');

    // Desactivar categoría
    const deactivateRes = await request(app)
      .patch(`/api/v1/categories/${catId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ activo: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.activo).toBe(false);

    // Por defecto NO aparece en GET /categories, pero SÍ con ?includeInactive=true
    const activeOnly = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activeOnly.body.data.some((c: { id: number }) => c.id === catId)).toBe(false);

    const withInactive = await request(app)
      .get('/api/v1/categories?includeInactive=true')
      .set('Authorization', `Bearer ${adminToken}`);
    const found = withInactive.body.data.find((c: { id: number }) => c.id === catId);
    expect(found).toBeDefined();
    expect(found.activo).toBe(false);
    expect(typeof found.total_productos).toBe('number');
  });

  it('GET /api/v1/exchange-rates/current incluye campos enriquecidos de origen y vigencia VE', async () => {
    const res = await request(app)
      .get('/api/v1/exchange-rates/current')
      .set('Authorization', `Bearer ${cajeroToken}`);

    expect(res.status).toBe(200);
    expect(['BCV_API', 'BCV_MANUAL']).toContain(res.body.data.fuente);
    expect(['EXTERNA', 'MANUAL']).toContain(res.body.data.origen_tipo);
    expect(res.body.data.fecha_referencia).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.data.fecha_hoy_ve).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof res.body.data.esta_desactualizada).toBe('boolean');
  });
});
