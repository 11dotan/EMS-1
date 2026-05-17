import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import businessRoutes from './routes/business.routes';
import employeeRoutes from './routes/employee.routes';
import attendanceRoutes from './routes/attendance.routes';
import reportRoutes from './routes/report.routes';
import qrRoutes from './routes/qr.routes';
import scheduleRoutes from './routes/schedule.routes';
import shiftTemplateRoutes from './routes/shiftTemplate.routes';
import availabilityRoutes from './routes/availability.routes';
import adminRoutes from './routes/admin.routes';
import payrollRoutes from './routes/payroll.routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://localhost:8081', 'http://localhost:19006'];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '10kb' }));

app.use('/auth', authRoutes);
app.use('/businesses', businessRoutes);
app.use('/employees', employeeRoutes);
app.use('/attendance', attendanceRoutes);
app.use('/reports', reportRoutes);
app.use('/qr', qrRoutes);
app.use('/schedules', scheduleRoutes);
app.use('/shift-templates', shiftTemplateRoutes);
app.use('/availability', availabilityRoutes);

app.use('/admin', adminRoutes);
app.use('/payroll', payrollRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

export default app;
