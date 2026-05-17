import api from './api';
import type { Employee, CreateEmployeeData, UpdateEmployeeData } from '../types';

export type { Employee, CreateEmployeeData, UpdateEmployeeData } from '../types';

export const employeeService = {
  getEmployees: () => api.get<Employee[]>('/employees').then((r) => r.data),

  createEmployee: (data: CreateEmployeeData) =>
    api.post<Employee>('/employees', data).then((r) => r.data),

  updateEmployee: (id: string, data: UpdateEmployeeData) =>
    api.patch<Employee>(`/employees/${id}`, data).then((r) => r.data),

  deleteEmployee: (id: string) =>
    api.delete(`/employees/${id}`).then((r) => r.data),
};
