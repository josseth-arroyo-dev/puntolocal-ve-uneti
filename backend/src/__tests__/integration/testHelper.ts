import request from 'supertest';
import { app } from '../../app';
import { env } from '../../config/env';

export async function loginAsSeededUser(role: 'ADMIN' | 'CAJERO'): Promise<{
  token: string;
  user: { id: number; nombre: string; username: string; rol: 'ADMIN' | 'CAJERO' };
}> {
  const username = role === 'ADMIN' ? env.SEED_ADMIN_USERNAME : env.SEED_CAJERO_USERNAME;
  const password = role === 'ADMIN' ? env.SEED_ADMIN_PASSWORD : env.SEED_CAJERO_PASSWORD;

  if (!username || !password) {
    throw new Error(`Credenciales semilla faltantes en .env para el rol ${role}`);
  }

  const res = await request(app).post('/api/v1/auth/login').send({ username, password });
  if (res.status !== 200 || !res.body?.data?.token) {
    throw new Error(`Fallo al autenticar usuario semilla ${role}: status ${res.status}`);
  }

  return res.body.data;
}
