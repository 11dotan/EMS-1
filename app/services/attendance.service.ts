import api from './api';
import type { AttendanceRecord } from '../types';

export type { AttendanceRecord } from '../types';

export const attendanceService = {
  clock: () =>
    api.post<{ action: 'clocked_in' | 'clocked_out'; attendance: AttendanceRecord }>('/attendance/clock').then((r) => r.data),

  getMyStatus: () =>
    api.get<AttendanceRecord | null>('/attendance/status').then((r) => r.data),

  getToday: () =>
    api.get<AttendanceRecord[]>('/attendance/today').then((r) => r.data),

  getMyMonthly: (month?: string) =>
    api.get<{ month: string; totalMinutes: number; daysWorked: number }>(
      '/attendance/my-month',
      { params: month ? { month } : {} }
    ).then((r) => r.data),

  getMyHistory: (month?: string) =>
    api.get<AttendanceRecord[]>('/attendance/my-history', { params: month ? { month } : {} }).then((r) => r.data),

  getByEmployee: (id: string) =>
    api.get<AttendanceRecord[]>(`/attendance/employee/${id}`).then((r) => r.data),
};
