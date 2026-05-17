// ─── Auth ─────────────────────────────────────────────────────────────────────

export type UserRole = 'SYSTEM_OWNER' | 'BUSINESS_OWNER' | 'EMPLOYEE';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  businessId?: string;
  employeeRole?: string;
  phone?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

// ─── Business ─────────────────────────────────────────────────────────────────

export interface Business {
  _id: string;
  name: string;
  ownerId: string | { _id: string; fullName: string; email: string };
  address?: string;
  workingHours?: { open: string; close: string };
  workWeekDays?: 5 | 6;
  standardDayHours?: number;
  createdAt: string;
}

// ─── Employee ─────────────────────────────────────────────────────────────────

export interface Employee {
  _id: string;
  fullName: string;
  email: string;
  role: 'EMPLOYEE';
  employeeRole?: string;
  phone?: string;
  hourlyRate?: number;
  isActive: boolean;
  businessId: string;
  createdAt: string;
}

export interface CreateEmployeeData {
  fullName: string;
  email: string;
  password: string;
  employeeRole?: string;
  phone?: string;
  hourlyRate?: number;
}

export interface UpdateEmployeeData {
  fullName?: string;
  email?: string;
  password?: string;
  employeeRole?: string;
  phone?: string;
  hourlyRate?: number;
  isActive?: boolean;
}

// ─── Attendance ───────────────────────────────────────────────────────────────

export interface AttendanceSession {
  clockIn: string;
  clockOut?: string;
  minutes?: number;
}

export interface AttendanceRecord {
  _id: string;
  employeeId: string | { _id: string; fullName: string; employeeRole?: string };
  businessId: string;
  date: string;
  sessions: AttendanceSession[];
  totalMinutes: number;
  status: 'active' | 'completed';
}

// ─── Schedule ─────────────────────────────────────────────────────────────────

export interface ShiftTemplate {
  _id: string;
  businessId: string;
  dayOfWeek: number;
  name: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface CreateTemplateData {
  dayOfWeek: number;
  name: string;
  startTime: string;
  endTime: string;
}

export interface UpdateTemplateData {
  name?: string;
  startTime?: string;
  endTime?: string;
  isActive?: boolean;
}

export interface Shift {
  _id: string;
  employeeId: string | { _id: string; fullName: string; employeeRole?: string };
  businessId: string;
  templateId?: string | { _id: string; name: string; dayOfWeek: number };
  date: string;
  startTime: string;
  endTime: string;
  role?: string;
}

export interface CreateShiftData {
  employeeId: string;
  date: string;
  startTime: string;
  endTime: string;
  role?: string;
}

export interface UpdateShiftData {
  startTime: string;
  endTime: string;
  role?: string;
}

// ─── Availability ─────────────────────────────────────────────────────────────

export type AvailabilityStatus = 'preferred' | 'available' | 'unavailable';

export interface AvailabilityRecord {
  _id: string;
  employeeId: string | { _id: string; fullName: string; employeeRole?: string };
  businessId: string;
  templateId: string;
  weekStart: string;
  status: AvailabilityStatus;
}

export interface AvailabilitySubmission {
  templateId: string;
  status: AvailabilityStatus;
}

// ─── Reports ──────────────────────────────────────────────────────────────────

export interface DailyReport {
  date: string;
  attendance: AttendanceRecord[];
  absent: { _id: string; fullName: string; employeeRole?: string }[];
  summary: {
    totalEmployees: number;
    present: number;
    absent: number;
    totalMinutes: number;
  };
}

export interface MonthlyReport {
  month: string;
  businessName?: string;
  employees: Array<{
    employee: { _id: string; fullName: string; employeeRole?: string };
    daysWorked: number;
    totalMinutes: number;
  }>;
}
