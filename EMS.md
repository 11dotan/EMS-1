# Employee Management System - MVP Plan

# Project Goal

Build an employee management system that includes:

- Employee management
- Role-based permissions
- Clock in / clock out system
- End-of-day reports
- Schedule management
- QR / barcode attendance system

The current goal is to build a working MVP, not a full SaaS platform.

---

# User Types

## 1. SYSTEM_OWNER

The owner of the entire platform.

Permissions:

- Access to all businesses
- Access to all users
- Delete businesses
- View all reports
- Full system control

---

## 2. BUSINESS_OWNER

The owner of a business.

Permissions:

- Manage employees
- Add employees
- Delete employees
- Edit working hours
- View reports
- Generate QR codes
- Manage schedules

---

## 3. EMPLOYEE

Regular employee.

Permissions:

- Clock in
- Clock out
- View personal work hours
- View assigned shifts

---

# Employee Roles

Examples:

- Waiter
- Bartender
- Shift Manager
- Cook
- Cashier

This field should be:

```ts
employeeRole;
```

---

# QR Flow

## Goal

Allow employees to clock in and out using a QR code.

---

# How It Works

## 1. Business Owner Creates QR

The QR belongs to the business.

---

## 2. Employee Scans QR

The QR opens a URL:

```txt
/clock/business-token
```

---

## 3. Employee Logs In

If the employee is not already authenticated.

---

## 4. System Checks Active Attendance

### If No Active Attendance Exists

The system performs:

```ts
Clock In
```

---

### If Active Attendance Exists

The system performs:

```ts
Clock Out
```

---

# Important

Do NOT create separate QR codes for clock in and clock out.

Use one smart QR code.

---

# System Pages

## 1. Login Page

- Login form
- Email
- Password

---

## 2. System Owner Dashboard

- All businesses
- All users
- Global reports

---

## 3. Business Dashboard

- Active employees
- Working hours
- Recent clock-ins
- Reports

---

## 4. Employees Page

- Employee list
- Add employee
- Edit employee
- Delete employee

---

## 5. Attendance Page

- Active employees
- Employees who clocked out
- Work hours

---

## 6. Reports Page

- End-of-day reports
- Employee hours
- Work summaries

---

## 7. Schedule Page

- Shift management
- Work schedules

---

## 8. QR Page

- Generate QR
- Print QR

---

# Tech Stack

## Frontend

- React
- TypeScript
- Vite
- TailwindCSS
- React Router
- Zustand

---

## Backend

- Node.js
- Express.js
- TypeScript

---

## Database

- MongoDB
- Mongoose

---

# Frontend Folder Structure

```txt
src/
│
├── pages/
│   ├── Login/
│   ├── Dashboard/
│   ├── Employees/
│   ├── Attendance/
│   ├── Reports/
│   └── Schedule/
│
├── components/
│   ├── ui/
│   ├── layout/
│   └── shared/
│
├── services/
│   ├── auth.service.ts
│   ├── employee.service.ts
│   ├── attendance.service.ts
│   └── report.service.ts
│
├── store/
│   ├── authStore.ts
│   └── businessStore.ts
│
├── hooks/
│
├── utils/
│
├── router/
│
├── constants/
│
├── styles/
│
├── App.tsx
└── main.tsx
```

---

# Backend Folder Structure

```txt
src/
│
├── controllers/
│   ├── auth.controller.ts
│   ├── employee.controller.ts
│   ├── attendance.controller.ts
│   └── report.controller.ts
│
├── models/
│   ├── User.ts
│   ├── Business.ts
│   ├── Attendance.ts
│   └── Schedule.ts
│
├── routes/
│   ├── auth.routes.ts
│   ├── employee.routes.ts
│   ├── attendance.routes.ts
│   └── report.routes.ts
│
├── services/
│   ├── auth.service.ts
│   ├── attendance.service.ts
│   └── report.service.ts
│
├── middleware/
│   ├── auth.middleware.ts
│   ├── role.middleware.ts
│   └── error.middleware.ts
│
├── utils/
│
├── config/
│
├── app.ts
└── server.ts
```

---

# MongoDB Collections

# users

```ts
{
  (_id,
    fullName,
    email,
    password,
    role,
    businessId,
    employeeRole,
    phone,
    isActive,
    createdAt);
}
```

---

# businesses

```ts
{
  (_id, name, ownerId, address, workingHours, createdAt);
}
```

---

# attendance

```ts
{
  (_id, employeeId, businessId, clockIn, clockOut, workedMinutes, status, date);
}
```

---

# schedules

```ts
{
  (_id, employeeId, businessId, startTime, endTime, role, date);
}
```

---

# qrCodes

```ts
{
  (_id, businessId, token, isActive);
}
```

---

# API Routes

# Auth

```txt
POST /auth/login
POST /auth/register
GET /auth/me
```

---

# Businesses

```txt
POST /businesses
GET /businesses
GET /businesses/:id
PATCH /businesses/:id
```

---

# Employees

```txt
POST /employees
GET /employees
PATCH /employees/:id
DELETE /employees/:id
```

---

# Attendance

```txt
POST /attendance/scan
GET /attendance/today
GET /attendance/employee/:id
```

---

# Reports

```txt
GET /reports/daily
GET /reports/monthly
```

---

# Attendance Logic

This is the most important part of the system.

The system must:

- Prevent duplicate clock-ins
- Prevent clock-out without clock-in
- Correctly calculate work hours
- Maintain attendance status

---

# Authentication

Use:

- JWT
- Access Tokens
- Refresh Tokens

---

# Middleware

## requireAuth

Checks whether the user is authenticated.

---

## requireRole

Example:

```ts
requireRole("BUSINESS_OWNER");
```

---

# First MVP

## Required Features

- Registration
- Login
- Create business
- Create employees
- Attendance system
- Basic reports
- QR system

---

## Not Required Yet

- GPS
- WhatsApp integration
- Face recognition
- Payroll
- Mobile app
- Notifications

---

# Recommended Development Order

## Step 1

Authentication

---

## Step 2

Businesses

---

## Step 3

Employees

---

## Step 4

Attendance Logic

---

## Step 5

Reports

---

## Step 6

QR System

---

# End-of-Day Reports

The report should include:

- Employee name
- Clock-in time
- Clock-out time
- Total worked hours
- Employees who did not arrive
- Active employees

---

# Important Notes

## Start Without QR First

First make sure the attendance logic works using:

- Clock In button
- Clock Out button

Only after that add QR functionality.

---

## Do Not Start With Scheduling System

Scheduling becomes complex very quickly.

Start with:

- Employees
- Attendance
- Reports

---

# Real Goal

Reach a point where a real business can:

- Create employees
- Clock employees in and out
- View working hours
- Generate reports

Phase 1 — Core Employee Experience (high impact, daily use)

Clock in/out from the app directly (not just QR)
Employee can view their own shift schedule
Employee monthly hours summary on dashboard
Phase 2 — Manager Workflow

Live dashboard: who's clocked in right now, today's hours
Approve/reject employee availability before scheduling
Search + filter on employees list
Phase 3 — Notifications & Reports

Shift reminders (push notification X hours before shift)
Export daily/monthly report as PDF or CSV
System Owner: edit/delete a business
Phase 4 — Polish & Technical

Pagination on attendance and employee lists
Pull-to-refresh on every data screen (audit all screens)
Real-time input validation (not just on submit)
Better empty states and error states across all screens
System Owner: view all employees across all businesses
