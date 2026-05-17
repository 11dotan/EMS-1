import api from './api';
import type { Shift, CreateShiftData, UpdateShiftData } from '../types';

export type { Shift, CreateShiftData, UpdateShiftData } from '../types';

export const scheduleService = {
  getByWeek: (sundayDate: string) =>
    api.get<Shift[]>(`/schedules/week?start=${sundayDate}`).then((r) => r.data),

  getMyShifts: () =>
    api.get<Shift[]>('/schedules/me').then((r) => r.data),

  createShift: (data: CreateShiftData) =>
    api.post<Shift>('/schedules', data).then((r) => r.data),

  updateShift: (id: string, data: UpdateShiftData) =>
    api.patch<Shift>(`/schedules/${id}`, data).then((r) => r.data),

  deleteShift: (id: string) =>
    api.delete(`/schedules/${id}`).then((r) => r.data),

  assignEmployee: (templateId: string, weekStart: string, employeeId: string) =>
    api.post<Shift>('/schedules/assign', { templateId, weekStart, employeeId }).then((r) => r.data),
};
