import api from './api';
import type { ShiftTemplate, CreateTemplateData, UpdateTemplateData } from '../types';

export type { ShiftTemplate, CreateTemplateData, UpdateTemplateData } from '../types';

export const shiftTemplateService = {
  getAll: () =>
    api.get<ShiftTemplate[]>('/shift-templates').then((r) => r.data),

  create: (data: CreateTemplateData) =>
    api.post<ShiftTemplate>('/shift-templates', data).then((r) => r.data),

  update: (id: string, data: UpdateTemplateData) =>
    api.patch<ShiftTemplate>(`/shift-templates/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    api.delete(`/shift-templates/${id}`).then((r) => r.data),
};
