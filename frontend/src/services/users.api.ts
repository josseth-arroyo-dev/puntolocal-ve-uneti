import { UserPublic, UserRole } from '../types/api';
import { apiRequest } from './httpClient';

export const usersApi = {
  list: () => apiRequest<UserPublic[]>('/users'),
  create: (payload: { nombre: string; username: string; password: string; rol: UserRole }) =>
    apiRequest<UserPublic>('/users', { method: 'POST', body: payload }),
  update: (
    id: number,
    payload: { nombre: string; username: string; rol: UserRole; password?: string },
  ) => apiRequest<UserPublic>(`/users/${id}`, { method: 'PUT', body: payload }),
  updateStatus: (id: number, activo: boolean) =>
    apiRequest<UserPublic>(`/users/${id}/status`, { method: 'PATCH', body: { activo } }),
};
