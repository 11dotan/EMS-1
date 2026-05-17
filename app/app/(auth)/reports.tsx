import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator,
  ScrollView, RefreshControl, Alert, TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { reportService } from '../../services/report.service';
import type { DailyReport, MonthlyReport } from '../../types';
import { fmtMinutes, fmtTime } from '../../utils/time';
import { exportXLSX } from '../../utils/exportXLSX';
import { APP_LOGO_BASE64 } from '../../assets/appLogo';
import { LoadingScreen, EmptyState, Avatar, SegmentedControl } from '../../components/ui';
import { Colors } from '../../constants/colors';

// ─── Date / month helpers ─────────────────────────────────────────────────────

const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

const fmtMonth = (ym: string) => {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const todayStr = () => new Date().toISOString().split('T')[0];
const currentMonth = () => new Date().toISOString().slice(0, 7);

const shiftDate = (date: string, days: number) => {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const shiftMonth = (ym: string, months: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + months);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// ─── Date navigator ───────────────────────────────────────────────────────────

function Navigator({ label, onPrev, onNext, disableNext }: { label: string; onPrev: () => void; onNext: () => void; disableNext: boolean }) {
  return (
    <View style={styles.nav}>
      <Ionicons name="chevron-back" size={20} color={Colors.primary} onPress={onPrev} style={styles.navBtn} />
      <Text style={styles.navLabel}>{label}</Text>
      <Ionicons
        name="chevron-forward"
        size={20}
        color={disableNext ? Colors.border : Colors.primary}
        onPress={disableNext ? undefined : onNext}
        style={styles.navBtn}
      />
    </View>
  );
}

// ─── Daily tab ────────────────────────────────────────────────────────────────

function DailyTab() {
  const [date, setDate] = useState(todayStr());
  const [report, setReport] = useState<DailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (d: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      setReport(await reportService.getDaily(d));
    } catch {
      Alert.alert('Error', 'Failed to load daily report');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(date); }, [date]));

  const goTo = (d: string) => { setDate(d); load(d); };

  if (loading) return <LoadingScreen />;

  const r = report;

  return (
    <ScrollView
      contentContainerStyle={styles.tabContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(date, true); }} />}
    >
      <Navigator
        label={fmtDate(date)}
        onPrev={() => goTo(shiftDate(date, -1))}
        onNext={() => goTo(shiftDate(date, 1))}
        disableNext={date >= todayStr()}
      />

      {r && (
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{r.summary.present}</Text>
            <Text style={styles.summaryLabel}>Present</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, r.summary.absent > 0 && { color: Colors.error }]}>{r.summary.absent}</Text>
            <Text style={styles.summaryLabel}>Absent</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{fmtMinutes(r.summary.totalMinutes)}</Text>
            <Text style={styles.summaryLabel}>Total Hours</Text>
          </View>
        </View>
      )}

      {r && r.attendance.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Attendance</Text>
          {r.attendance.map((rec) => {
            const emp = typeof rec.employeeId === 'object' ? rec.employeeId : null;
            return (
              <View key={rec._id} style={styles.card}>
                <View style={styles.cardLeft}>
                  <Avatar name={emp?.fullName ?? '?'} size={40} />
                  <View>
                    <Text style={styles.cardName}>{emp?.fullName ?? '—'}</Text>
                    <Text style={styles.cardRole}>{emp?.employeeRole ?? 'Employee'}</Text>
                  </View>
                </View>
                <View style={styles.cardRight}>
                  <Text style={styles.cardTime}>
                    {fmtTime(rec.clockIn)}{rec.clockOut ? ` → ${fmtTime(rec.clockOut)}` : ' (active)'}
                  </Text>
                  {rec.workedMinutes !== undefined && (
                    <Text style={styles.cardHours}>{fmtMinutes(rec.workedMinutes)}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </>
      )}

      {r && r.absent.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Did Not Arrive</Text>
          {r.absent.map((emp) => (
            <View key={emp._id} style={[styles.card, { opacity: 0.7 }]}>
              <View style={styles.cardLeft}>
                <Avatar name={emp.fullName} size={40} />
                <View>
                  <Text style={styles.cardName}>{emp.fullName}</Text>
                  <Text style={styles.cardRole}>{emp.employeeRole ?? 'Employee'}</Text>
                </View>
              </View>
              <View style={styles.absentBadge}>
                <Text style={styles.absentBadgeText}>Absent</Text>
              </View>
            </View>
          ))}
        </>
      )}

      {r && r.attendance.length === 0 && r.absent.length === 0 && (
        <EmptyState icon="document-outline" message="No data for this day." />
      )}
    </ScrollView>
  );
}

// ─── Monthly tab ──────────────────────────────────────────────────────────────

function MonthlyTab() {
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async (m: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      setReport(await reportService.getMonthly(m));
    } catch {
      Alert.alert('Error', 'Failed to load monthly report');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(month); }, [month]));

  const goTo = (m: string) => { setMonth(m); load(m); };

  const handleExport = async () => {
    if (!report?.employees.length) return;
    setExporting(true);
    try {
      const totalMins = report.employees.reduce((s, r) => s + r.totalMinutes, 0);
      await exportXLSX(
        `attendance-${month}.xlsx`,
        'Attendance',
        [
          { header: 'Employee',    key: 'name',  width: 24 },
          { header: 'Role',        key: 'role',  width: 18 },
          { header: 'Days Worked', key: 'days',  width: 14, align: 'center' },
          { header: 'Total Hours', key: 'hours', width: 14, numFmt: '0.00', align: 'right' },
        ],
        report.employees.map((r) => [
          r.employee.fullName,
          r.employee.employeeRole ?? 'Employee',
          r.daysWorked,
          parseFloat((r.totalMinutes / 60).toFixed(2)),
        ]),
        { label: 'TOTAL', values: ['', report.employees.reduce((s, r) => s + r.daysWorked, 0), parseFloat((totalMins / 60).toFixed(2))] },
        {
          businessName: report.businessName,
          reportTitle:  'Attendance Report',
          period:       fmtMonth(month),
          logoBase64:   APP_LOGO_BASE64 ?? undefined,
        },
      );
    } catch {
      Alert.alert('Error', 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <ScrollView
      contentContainerStyle={styles.tabContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(month, true); }} />}
    >
      <Navigator
        label={fmtMonth(month)}
        onPrev={() => goTo(shiftMonth(month, -1))}
        onNext={() => goTo(shiftMonth(month, 1))}
        disableNext={month >= currentMonth()}
      />
      {report && report.employees.length > 0 && (
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
          {exporting
            ? <ActivityIndicator size="small" color={Colors.primary} />
            : <><Ionicons name="download-outline" size={15} color={Colors.primary} /><Text style={styles.exportBtnText}>Export XLSX</Text></>
          }
        </TouchableOpacity>
      )}

      {report && report.employees.length > 0 ? (
        report.employees.map((row) => (
          <View key={row.employee._id} style={styles.card}>
            <View style={styles.cardLeft}>
              <Avatar name={row.employee.fullName} size={40} />
              <View>
                <Text style={styles.cardName}>{row.employee.fullName}</Text>
                <Text style={styles.cardRole}>{row.employee.employeeRole ?? 'Employee'}</Text>
              </View>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.cardHours}>{fmtMinutes(row.totalMinutes)}</Text>
              <Text style={styles.cardDays}>{row.daysWorked} {row.daysWorked === 1 ? 'day' : 'days'}</Text>
            </View>
          </View>
        ))
      ) : (
        <EmptyState icon="bar-chart-outline" message="No data for this month." />
      )}
    </ScrollView>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

const TAB_OPTIONS = [
  { label: 'Daily', value: 'daily' },
  { label: 'Monthly', value: 'monthly' },
];

export default function ReportsScreen() {
  const [tab, setTab] = useState('daily');

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />
      {tab === 'daily' ? <DailyTab /> : <MonthlyTab />}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  tabContent: { padding: 16, paddingBottom: 32 },

  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  navBtn: { padding: 8 },
  navLabel: { fontSize: 15, fontWeight: '600', color: Colors.text, flex: 1, textAlign: 'center' },

  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.white, borderRadius: 12, padding: 14, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  summaryValue: { fontSize: 22, fontWeight: '700', color: Colors.primary, marginBottom: 2 },
  summaryLabel: { fontSize: 11, color: Colors.textMuted, textAlign: 'center' },

  sectionTitle: { fontSize: 13, fontWeight: '600', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },

  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.white, borderRadius: 12, padding: 14, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  cardRight: { alignItems: 'flex-end' },
  cardName: { fontSize: 14, fontWeight: '600', color: Colors.text },
  cardRole: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  cardTime: { fontSize: 12, color: Colors.textMuted },
  cardHours: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  cardDays: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  absentBadge: { backgroundColor: '#fee2e2', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  absentBadgeText: { fontSize: 11, color: Colors.error, fontWeight: '600' },
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end',
    borderWidth: 1, borderColor: Colors.primary, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 7, marginBottom: 12,
  },
  exportBtnText: { fontSize: 13, fontWeight: '600', color: Colors.primary },
});
