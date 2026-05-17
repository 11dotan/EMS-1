import api from './api';
import type { AvailabilityRecord, AvailabilitySubmission } from '../types';

export type { AvailabilityRecord, AvailabilityStatus, AvailabilitySubmission } from '../types';

export const availabilityService = {
  submit: (weekStart: string, submissions: AvailabilitySubmission[]) =>
    api.put('/availability', { weekStart, submissions }).then((r) => r.data),

  getMine: (weekStart: string) =>
    api.get<AvailabilityRecord[]>(`/availability/me?weekStart=${weekStart}`).then((r) => r.data),

  getForWeek: (weekStart: string) =>
    api.get<AvailabilityRecord[]>(`/availability?weekStart=${weekStart}`).then((r) => r.data),
};
