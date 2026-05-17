import api from './api';
import { AttendanceRecord } from './attendance.service';

export const qrService = {
  getToken: () =>
    api.get<{ token: string | null }>('/qr').then((r) => r.data),

  generate: () =>
    api.post<{ token: string }>('/qr/generate').then((r) => r.data),

  clockByToken: (token: string) =>
    api.post<{ action: 'clocked_in' | 'clocked_out'; attendance: AttendanceRecord }>(`/qr/clock/${token}`).then((r) => r.data),
};
