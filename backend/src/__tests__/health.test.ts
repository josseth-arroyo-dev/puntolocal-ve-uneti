import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from '../app';
import { closePool } from '../config/database';

describe('GET /api/v1/health', () => {
  afterAll(async () => {
    await closePool();
  });

  it('debe responder 200 OK con estado de API, APP_MODE y conexión MySQL activa', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data).toMatchObject({
      status: 'ok',
      database: 'connected',
    });
    expect(['local', 'demo']).toContain(response.body.data.app_mode);
    expect(typeof response.body.data.timestamp).toBe('string');
  });
});
