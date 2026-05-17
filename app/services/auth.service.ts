import api from './api';
import type { AuthUser, AuthResponse } from '../types';

export const authService = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),

  register: (data: { fullName: string; email: string; password: string; role: string; phone?: string }) =>
    api.post<AuthResponse>('/auth/register', data).then((r) => r.data),

  me: () => api.get<AuthUser>('/auth/me').then((r) => r.data),

  logout: () => api.post('/auth/logout'),

  updateProfile: (data: { fullName?: string; currentPassword?: string; newPassword?: string; phone?: string }) =>
    api.patch<AuthUser>('/auth/profile', data).then((r) => r.data),

  savePushToken: (pushToken: string) =>
    api.post('/auth/push-token', { pushToken }).then((r) => r.data),
};
