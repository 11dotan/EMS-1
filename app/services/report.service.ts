import api from './api';
import type { DailyReport, MonthlyReport } from '../types';

export type { DailyReport, MonthlyReport } from '../types';

export const reportService = {
  getDaily: (date: string) =>
    api.get<DailyReport>(`/reports/daily?date=${date}`).then((r) => r.data),

  getMonthly: (month: string) =>
    api.get<MonthlyReport>(`/reports/monthly?month=${month}`).then((r) => r.data),

  getDailyForBusiness: (businessId: string, date: string) =>
    api.get<DailyReport>(`/reports/daily?businessId=${businessId}&date=${date}`).then((r) => r.data),

  getMonthlyForBusiness: (businessId: string, month: string) =>
    api.get<MonthlyReport>(`/reports/monthly?businessId=${businessId}&month=${month}`).then((r) => r.data),
};
