import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
  FlatList, RefreshControl, Alert, Modal,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { attendanceService } from '../../services/attendance.service';
import type { AttendanceRecord } from '../../types';
import { fmtMinutes, fmtTime, elapsedMinutes } from '../../utils/time';
import { showClockNotification } from '../../utils/notifications';
import { LoadingScreen, EmptyState } from '../../components/ui';
import { Colors } from '../../constants/colors';

const employeeName = (record: AttendanceRecord): string =>
  typeof record.employeeId === 'object' ? record.employeeId.fullName : '—';

const employeeRole = (record: AttendanceRecord): string =>
  typeof record.employeeId === 'object' ? record.employeeId.employeeRole ?? '' : '';

// ─── Employee view ────────────────────────────────────────────────────────────

function EmployeeAttendance() {
  const [tab, setTab] = useState<'today' | 'history'>('today');

  // ── Today ─────────────────────────────────────────────────────────────────────
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [clocking, setClocking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showEarlyConfirm, setShowEarlyConfirm] = useState(false);

  // ── History ───────────────────────────────────────────────────────────────────
  const [historyMonth, setHistoryMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [historyRecords, setHistoryRecords] = useState<AttendanceRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadToday = useCallback(async () => {
    try {
      const data = await attendanceService.getMyStatus();
      setRecord(data);
      if (data?.status === 'active') {
        const cur = data.sessions[data.sessions.length - 1];
        setElapsed(elapsedMinutes(cur.clockIn));
      }
    } catch {
      Alert.alert('Error', 'Failed to load attendance status');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (month: string) => {
    setHistoryLoading(true);
    try {
      const data = await attendanceService.getMyHistory(month);
      setHistoryRecords(data);
    } catch {
      // non-fatal
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadToday(); }, [loadToday]));

  useEffect(() => {
    if (tab === 'history') loadHistory(historyMonth);
  }, [tab, historyMonth, loadHistory]);

  useEffect(() => {
    if (record?.status !== 'active') return;
    const cur = record.sessions[record.sessions.length - 1];
    const interval = setInterval(() => {
      setElapsed(elapsedMinutes(cur.clockIn));
    }, 30000);
    return () => clearInterval(interval);
  }, [record]);

  const doClockAction = async () => {
    setClocking(true);
    try {
      const { action, attendance } = await attendanceService.clock();
      setRecord(attendance);
      if (action === 'clocked_in') {
        setElapsed(0);
        showClockNotification('clocked_in').catch(() => null);
      } else {
        const lastSession = attendance.sessions[attendance.sessions.length - 1];
        showClockNotification('clocked_out', lastSession?.minutes, lastSession?.clockIn).catch(() => null);
      }
    } catch {
      Alert.alert('Error', 'Clock action failed. Try again.');
    } finally {
      setClocking(false);
    }
  };

  const handleClock = () => {
    if (record?.status === 'active' && elapsed <= 15) {
      setShowEarlyConfirm(true);
      return;
    }
    doClockAction();
  };

  const goHistoryMonth = (dir: 1 | -1) => {
    setHistoryMonth((prev) => {
      const [y, m] = prev.split('-').map(Number);
      const d = new Date(y, m - 1 + dir, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
  };

  const fmtMonthLabel = (ym: string) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const fmtDate = (dateStr: string) =>
    new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const totalHistoryMins = historyRecords.reduce((sum, r) => sum + r.totalMinutes, 0);

  if (loading) return <LoadingScreen />;

  const isClockedIn     = record?.status === 'active';
  const currentSession  = record?.sessions?.[record.sessions.length - 1];
  const totalToday      = isClockedIn
    ? (record?.totalMinutes ?? 0) + elapsed
    : (record?.totalMinutes ?? 0);

  return (
    <View style={styles.container}>
      {/* Tab bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'today' && styles.tabBtnActive]}
          onPress={() => setTab('today')}
        >
          <Text style={[styles.tabBtnText, tab === 'today' && styles.tabBtnTextActive]}>Today</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'history' && styles.tabBtnActive]}
          onPress={() => setTab('history')}
        >
          <Text style={[styles.tabBtnText, tab === 'history' && styles.tabBtnTextActive]}>History</Text>
        </TouchableOpacity>
      </View>

      {/* ── Today tab ── */}
      {tab === 'today' && (
        <View style={styles.todayContent}>
          {/* Status card */}
          <View style={[styles.statusCard, isClockedIn ? styles.statusCardIn : styles.statusCardOut]}>
            <View style={[styles.statusDot, { backgroundColor: isClockedIn ? Colors.success : Colors.textMuted }]} />
            <Text style={styles.statusLabel}>
              {isClockedIn ? 'Clocked In' : record ? 'Clocked Out' : 'Not Started'}
            </Text>
            {isClockedIn && currentSession && (
              <>
                <Text style={styles.clockTime}>Since {fmtTime(currentSession.clockIn)}</Text>
                <Text style={styles.elapsed}>{fmtMinutes(elapsed)} this session</Text>
              </>
            )}
            {totalToday > 0 && (
              <Text style={styles.totalToday}>Total today: {fmtMinutes(totalToday)}</Text>
            )}
          </View>

          {/* Sessions list */}
          {record && record.sessions.length > 0 && (
            <View style={styles.sessionsCard}>
              <Text style={styles.sessionsTitle}>Today's Sessions</Text>
              {record.sessions.map((s, i) => (
                <View key={i} style={[styles.sessionRow, i === 0 && { borderTopWidth: 0 }]}>
                  <View style={styles.sessionDot} />
                  <Text style={styles.sessionTimes}>
                    {fmtTime(s.clockIn)}{s.clockOut ? ` → ${fmtTime(s.clockOut)}` : ' → now'}
                  </Text>
                  <Text style={styles.sessionDuration}>
                    {s.minutes !== undefined ? fmtMinutes(s.minutes) : fmtMinutes(elapsed)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Clock button — always available */}
          <TouchableOpacity
            style={[
              styles.clockBtn,
              isClockedIn ? styles.clockBtnOut : styles.clockBtnIn,
              clocking && styles.btnDisabled,
            ]}
            onPress={handleClock}
            disabled={clocking}
          >
            {clocking ? (
              <ActivityIndicator color={Colors.white} size="large" />
            ) : (
              <>
                <Ionicons
                  name={isClockedIn ? 'log-out-outline' : 'log-in-outline'}
                  size={32}
                  color={Colors.white}
                />
                <Text style={styles.clockBtnText}>{isClockedIn ? 'Clock Out' : 'Clock In'}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Early clock-out confirmation */}
      <Modal visible={showEarlyConfirm} transparent animationType="fade" onRequestClose={() => setShowEarlyConfirm(false)}>
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>Clock Out Early?</Text>
            <Text style={styles.confirmMsg}>
              You've only been clocked in for {elapsed > 0 ? fmtMinutes(elapsed) : 'less than a minute'}. Are you sure?
            </Text>
            <View style={styles.confirmBtns}>
              <TouchableOpacity style={styles.confirmCancel} onPress={() => setShowEarlyConfirm(false)}>
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmOk} onPress={() => { setShowEarlyConfirm(false); doClockAction(); }}>
                <Text style={styles.confirmOkText}>Clock Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── History tab ── */}
      {tab === 'history' && (
        <View style={{ flex: 1 }}>
          <View style={styles.nav}>
            <TouchableOpacity onPress={() => goHistoryMonth(-1)} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={20} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.navLabel}>{fmtMonthLabel(historyMonth)}</Text>
            <TouchableOpacity onPress={() => goHistoryMonth(1)} style={styles.navBtn}>
              <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          {historyLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          ) : historyRecords.length === 0 ? (
            <EmptyState icon="time-outline" message="No shifts this month." />
          ) : (
            <FlatList
              data={historyRecords}
              keyExtractor={(r) => r._id}
              contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
              ListHeaderComponent={
                <Text style={styles.historyTotal}>
                  {historyRecords.length} shifts · {fmtMinutes(totalHistoryMins)} total
                </Text>
              }
              renderItem={({ item }) => {
                const firstIn = item.sessions[0]?.clockIn;
                const lastOut = item.sessions[item.sessions.length - 1]?.clockOut;
                return (
                  <View style={styles.historyRow}>
                    <View>
                      <Text style={styles.historyDate}>{fmtDate(item.date)}</Text>
                      {item.sessions.length > 1 && (
                        <Text style={styles.historySessions}>{item.sessions.length} sessions</Text>
                      )}
                    </View>
                    <View style={styles.historyRight}>
                      <Text style={styles.historyTimes}>
                        {firstIn ? fmtTime(firstIn) : '—'}
                        {lastOut ? ` → ${fmtTime(lastOut)}` : ''}
                      </Text>
                      <Text style={styles.historyDuration}>{fmtMinutes(item.totalMinutes)}</Text>
                    </View>
                  </View>
                );
              }}
            />
          )}
        </View>
      )}
    </View>
  );
}

// ─── Business owner view ──────────────────────────────────────────────────────

function BusinessAttendance() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [, setTick] = useState(0);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await attendanceService.getToday();
      setRecords(data);
    } catch {
      Alert.alert('Error', 'Failed to load today\'s attendance');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // refresh elapsed times every minute
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  const active     = records.filter((r) => r.status === 'active');
  const completed  = records.filter((r) => r.status === 'completed');
  const totalMinutes = records.reduce((sum, r) => sum + r.totalMinutes, 0);

  const renderRecord = ({ item }: { item: AttendanceRecord }) => {
    const isActive   = item.status === 'active';
    const curSession = item.sessions[item.sessions.length - 1];
    const firstIn    = item.sessions[0]?.clockIn;
    const lastOut    = item.sessions[item.sessions.length - 1]?.clockOut;
    const mins       = isActive
      ? item.totalMinutes + (curSession ? elapsedMinutes(curSession.clockIn) : 0)
      : item.totalMinutes;
    return (
      <View style={styles.row}>
        <View style={[styles.rowDot, { backgroundColor: isActive ? Colors.success : Colors.border }]} />
        <View style={styles.rowInfo}>
          <Text style={styles.rowName}>{employeeName(item)}</Text>
          {employeeRole(item) ? <Text style={styles.rowRole}>{employeeRole(item)}</Text> : null}
          {item.sessions.length > 1 && (
            <Text style={styles.rowSessions}>{item.sessions.length} sessions</Text>
          )}
        </View>
        <View style={styles.rowRight}>
          <Text style={styles.rowTime}>
            {firstIn ? fmtTime(firstIn) : '—'}{lastOut ? ` → ${fmtTime(lastOut)}` : ''}
          </Text>
          <Text style={[styles.rowHours, isActive && { color: Colors.success }]}>
            {fmtMinutes(mins)}{isActive ? ' (active)' : ''}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { padding: 16 }]}>
      {/* Summary strip */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{active.length}</Text>
          <Text style={styles.summaryLabel}>Clocked In</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{completed.length}</Text>
          <Text style={styles.summaryLabel}>Completed</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{fmtMinutes(totalMinutes)}</Text>
          <Text style={styles.summaryLabel}>Total Hours</Text>
        </View>
      </View>

      <FlatList
        data={records}
        keyExtractor={(r) => r._id}
        renderItem={renderRecord}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />
        }
        ListEmptyComponent={
          <EmptyState icon="time-outline" message="No attendance records for today." />
        }
        contentContainerStyle={records.length === 0 ? styles.emptyContainer : { paddingBottom: 20 }}
      />
    </View>
  );
}

// ─── Router ───────────────────────────────────────────────────────────────────

export default function AttendanceScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'EMPLOYEE') return <EmployeeAttendance />;
  return <BusinessAttendance />;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Employee tabs
  tabBar:          { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabBtn:          { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive:    { borderBottomColor: Colors.primary },
  tabBtnText:      { fontSize: 13, fontWeight: '500', color: Colors.textMuted },
  tabBtnTextActive:{ color: Colors.primary, fontWeight: '600' },
  todayContent:    { flex: 1, padding: 16 },

  // Month navigator
  nav:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  navBtn:  { padding: 6 },
  navLabel:{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '600', color: Colors.text },

  // History
  historyTotal:    { fontSize: 13, color: Colors.textMuted, marginBottom: 12 },
  historyRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.white, borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  historyDate:     { fontSize: 13, fontWeight: '600', color: Colors.text },
  historyRight:    { alignItems: 'flex-end' },
  historyTimes:    { fontSize: 12, color: Colors.textMuted },
  historyDuration: { fontSize: 13, fontWeight: '700', color: Colors.primary, marginTop: 2 },

  // Employee
  statusCard: {
    borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  statusCardIn: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0' },
  statusCardOut: { backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border },
  statusDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 10 },
  statusLabel: { fontSize: 20, fontWeight: '700', color: Colors.text, marginBottom: 8 },
  clockTime: { fontSize: 15, color: Colors.textMuted, marginBottom: 4 },
  elapsed:      { fontSize: 24, fontWeight: '700', color: Colors.primary, marginTop: 4 },
  totalToday:   { fontSize: 14, fontWeight: '600', color: Colors.primary, marginTop: 8 },
  sessionsCard:  { backgroundColor: Colors.white, borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  sessionsTitle: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  sessionRow:    { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopWidth: 1, borderTopColor: Colors.border },
  sessionDot:    { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary },
  sessionTimes:  { flex: 1, fontSize: 13, color: Colors.text },
  sessionDuration: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  clockBtn: {
    borderRadius: 80, width: 160, height: 160, alignSelf: 'center',
    justifyContent: 'center', alignItems: 'center', gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6,
  },
  clockBtnIn: { backgroundColor: Colors.primary },
  clockBtnOut: { backgroundColor: Colors.error },
  btnDisabled: { opacity: 0.6 },
  clockBtnText: { color: Colors.white, fontWeight: '700', fontSize: 18 },
  confirmOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 32 },
  confirmBox: { backgroundColor: Colors.white, borderRadius: 16, padding: 24, width: '100%', maxWidth: 360 },
  confirmTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, marginBottom: 8 },
  confirmMsg: { fontSize: 14, color: Colors.textMuted, lineHeight: 20, marginBottom: 24 },
  confirmBtns: { flexDirection: 'row', gap: 12 },
  confirmCancel: { flex: 1, borderWidth: 1, borderColor: Colors.border, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  confirmCancelText: { fontSize: 14, fontWeight: '600', color: Colors.text },
  confirmOk: { flex: 1, backgroundColor: Colors.error, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  confirmOkText: { fontSize: 14, fontWeight: '600', color: Colors.white },
  doneCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center',
    backgroundColor: '#f0fdf4', borderRadius: 12, padding: 16, marginTop: 16,
  },
  doneText: { fontSize: 15, color: Colors.success, fontWeight: '600' },

  // Business owner
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.white, borderRadius: 12, padding: 14, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  summaryValue: { fontSize: 22, fontWeight: '700', color: Colors.primary, marginBottom: 2 },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, textAlign: 'center' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.white, borderRadius: 12, padding: 14, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  rowDot: { width: 10, height: 10, borderRadius: 5 },
  rowInfo: { flex: 1 },
  rowName: { fontSize: 14, fontWeight: '600', color: Colors.text },
  rowRole:     { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  rowSessions: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  historySessions: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  rowTime: { fontSize: 12, color: Colors.textMuted },
  rowHours: { fontSize: 13, fontWeight: '600', color: Colors.text, marginTop: 2 },
  emptyContainer: { flex: 1, justifyContent: 'center' },
});
