import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { closePool } from '../../config/database';
import { deleteLocalProductImage, PRODUCT_UPLOADS_DIR } from '../../middlewares/upload.middleware';
import { loginAsSeededUser } from './testHelper';

// PNG 1x1 píxel válido (67 bytes, magic bytes 89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Imágenes Locales de Productos (Integración MySQL + Multer)', () => {
  let adminToken: string;
  let cajeroToken: string;
  let productId: number;
  const createdImageUrls: string[] = [];

  beforeAll(async () => {
    const admin = await loginAsSeededUser('ADMIN');
    const cajero = await loginAsSeededUser('CAJERO');
    adminToken = admin.token;
    cajeroToken = cajero.token;

    const listRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`);
    productId = listRes.body.data[0].id as number;
  });

  afterAll(async () => {
    for (const url of createdImageUrls) {
      deleteLocalProductImage(url);
    }
    await closePool();
  });

  it('bloquea con 403 al rol CAJERO en POST y DELETE /api/v1/products/:id/image', async () => {
    const postRes = await request(app)
      .post(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${cajeroToken}`)
      .attach('image', VALID_PNG_BUFFER, { filename: 'foto.png', contentType: 'image/png' });
    expect(postRes.status).toBe(403);
    expect(postRes.body.error.code).toBe('FORBIDDEN');

    const delRes = await request(app)
      .delete(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${cajeroToken}`);
    expect(delRes.status).toBe(403);
  });

  it('rechaza con 400 formatos no permitidos (ej. text/plain o archivo no imagen)', async () => {
    const badMime = await request(app)
      .post(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('archivo de texto plano'), {
        filename: 'notas.txt',
        contentType: 'text/plain',
      });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error.code).toBe('FORMATO_IMAGEN_INVALIDO');

    const spoofedPng = await request(app)
      .post(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('no soy un png real pero finjo mimetype'), {
        filename: 'falso.png',
        contentType: 'image/png',
      });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body.error.code).toBe('FORMATO_IMAGEN_INVALIDO');
  });

  it('sube imagen PNG localmente, la persiste en MySQL, la sirve en /uploads, la reemplaza limpiando la anterior y la elimina', async () => {
    // 1. Subir primera imagen
    const upload1 = await request(app)
      .post(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', VALID_PNG_BUFFER, { filename: 'producto.png', contentType: 'image/png' });

    expect(upload1.status).toBe(200);
    const firstUrl = upload1.body.data.imagen_url as string;
    expect(firstUrl).toMatch(new RegExp(`^/uploads/products/prod-${productId}-\\d+\\.png$`));
    createdImageUrls.push(firstUrl);

    const firstDiskPath = path.join(PRODUCT_UPLOADS_DIR, path.basename(firstUrl));
    expect(fs.existsSync(firstDiskPath)).toBe(true);

    // Verificar entrega estática local en /uploads/products/...
    const staticRes = await request(app).get(firstUrl);
    expect(staticRes.status).toBe(200);
    expect(staticRes.headers['content-type']).toContain('image/png');

    // Esperar 10ms para garantizar timestamp distinto al reemplazar
    await new Promise((r) => setTimeout(r, 15));

    // 2. Reemplazar imagen -> la anterior debe borrarse del disco
    const upload2 = await request(app)
      .post(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', VALID_PNG_BUFFER, { filename: 'producto-v2.png', contentType: 'image/png' });

    expect(upload2.status).toBe(200);
    const secondUrl = upload2.body.data.imagen_url as string;
    expect(secondUrl).not.toBe(firstUrl);
    createdImageUrls.push(secondUrl);

    const secondDiskPath = path.join(PRODUCT_UPLOADS_DIR, path.basename(secondUrl));
    expect(fs.existsSync(secondDiskPath)).toBe(true);
    expect(fs.existsSync(firstDiskPath)).toBe(false);

    // 3. Eliminar imagen -> limpia BD y disco
    const delRes = await request(app)
      .delete(`/api/v1/products/${productId}/image`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.imagen_url).toBeNull();
    expect(fs.existsSync(secondDiskPath)).toBe(false);
  });
});
