import api from './api';
import type { Business, Employee } from '../types';

export type { Business } from '../types';

export const businessService = {
  getMyBusiness: () => api.get<Business>('/businesses/mine').then((r) => r.data),

  getBusinesses: () => api.get<Business[]>('/businesses').then((r) => r.data),

  createBusiness: (data: { name: string; address?: string }) =>
    api.post<Business>('/businesses', data).then((r) => r.data),

  createBusinessAsAdmin: (data: {
    name: string;
    address?: string;
    ownerEmail: string;
    ownerName?: string;
    ownerPassword?: string;
  }) => api.post<Business>('/businesses/admin', data).then((r) => r.data),

  updateBusiness: (id: string, data: { name?: string; address?: string; workingHours?: { open: string; close: string } }) =>
    api.patch<Business>(`/businesses/${id}`, data).then((r) => r.data),

  deleteBusiness: (id: string) =>
    api.delete(`/businesses/${id}`).then((r) => r.data),

  getBusinessEmployees: (businessId: string) =>
    api.get<Employee[]>(`/businesses/${businessId}/employees`).then((r) => r.data),

  updateBusinessUser: (
    businessId: string,
    userId: string,
    data: { fullName?: string; email?: string; password?: string; employeeRole?: string; phone?: string },
  ) => api.patch(`/businesses/${businessId}/users/${userId}`, data).then((r) => r.data),
};
