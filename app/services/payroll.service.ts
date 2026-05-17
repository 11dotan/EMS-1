import api from './api';

export interface PayrollEmployee {
  employeeId:    string;
  fullName:      string;
  employeeRole?: string;
  hourlyRate?:   number;
  isActive:      boolean;
  daysWorked:    number;
  totalMinutes:  number;
  regularMins:   number;
  ot125Mins:     number;
  ot150Mins:     number;
  regularPay:    number | null;
  ot125Pay:      number | null;
  ot150Pay:      number | null;
  pay:           number | null;
}

export interface PayrollSummary {
  month:            string;
  businessName:     string;
  standardDayHours: number;
  workWeekDays:     number;
  employees:        PayrollEmployee[];
  totalPay:         number;
}

export const payrollService = {
  getPayroll: (month?: string) =>
    api.get<PayrollSummary>('/payroll', { params: month ? { month } : {} }).then((r) => r.data),
};
