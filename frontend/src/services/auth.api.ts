import { AuthUser, HealthInfo, LoginResponse } from '../types/api';
import { apiRequest } from './httpClient';

export const authApi = {
  getHealth: () => apiRequest<HealthInfo>('/health', { skipAuth: true }),
  login: (username: string, password: string) =>
    apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username, password },
      skipAuth: true,
    }),
  me: () => apiRequest<{ user: AuthUser }>('/auth/me'),
};
