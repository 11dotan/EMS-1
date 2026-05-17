import mongoose from 'mongoose';
import Attendance from '../models/Attendance';

const todayString = () => new Date().toISOString().split('T')[0];

export const clockToggle = async (
  employeeId: string,
  businessId: mongoose.Types.ObjectId | string
) => {
  const date = todayString();
  const record = await Attendance.findOne({ employeeId, date });

  // ── No record yet → first clock-in of the day ─────────────────────────────
  if (!record) {
    const newRecord = await Attendance.create({
      employeeId,
      businessId,
      date,
      sessions: [{ clockIn: new Date() }],
      totalMinutes: 0,
      status: 'active',
    });
    return { action: 'clocked_in' as const, attendance: newRecord };
  }

  // ── Currently clocked in → clock out, close the active session ────────────
  if (record.status === 'active') {
    const lastSession = record.sessions[record.sessions.length - 1];
    const clockOut = new Date();
    const minutes = Math.round((clockOut.getTime() - lastSession.clockIn.getTime()) / 60000);
    lastSession.clockOut = clockOut;
    lastSession.minutes  = minutes;
    record.totalMinutes += minutes;
    record.status = 'completed';
    await record.save();
    return { action: 'clocked_out' as const, attendance: record };
  }

  // ── Previously clocked out → start a new session ──────────────────────────
  record.sessions.push({ clockIn: new Date() });
  record.status = 'active';
  await record.save();
  return { action: 'clocked_in' as const, attendance: record };
};
