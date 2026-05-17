import api from './api';

export interface AdminStats {
  businesses: number;
  businessOwners: number;
  employees: number;
  activeEmployees: number;
  clockedInNow: number;
}

export const adminService = {
  getStats: () => api.get<AdminStats>('/admin/stats').then((r) => r.data),
};
