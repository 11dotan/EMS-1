import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { payrollService, PayrollEmployee } from '../../services/payroll.service';
import { fmtMinutes } from '../../utils/time';
import { exportXLSX } from '../../utils/exportXLSX';
import { APP_LOGO_BASE64 } from '../../assets/appLogo';
import { LoadingScreen, EmptyState, Avatar } from '../../components/ui';
import { Colors } from '../../constants/colors';

const fmtMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const fmtHours = (mins: number) => (mins / 60).toFixed(2) + 'h';

export default function PayrollScreen() {
  const [month, setMonth]           = useState(() => new Date().toISOString().slice(0, 7));
  const [employees, setEmployees]   = useState<PayrollEmployee[]>([]);
  const [totalPay, setTotalPay]     = useState(0);
  const [stdHours, setStdHours]     = useState(8);
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting]   = useState(false);
  const [expanded, setExpanded]     = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await payrollService.getPayroll(month);
      setEmployees(data.employees);
      setTotalPay(data.totalPay);
      setStdHours(data.standardDayHours);
      setBusinessName(data.businessName);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [month]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const changeMonth = (dir: 1 | -1) => {
    setMonth((prev) => {
      const [y, m] = prev.split('-').map(Number);
      const d = new Date(y, m - 1 + dir, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
  };

  const handleExport = async () => {
    if (!employees.length) return;
    setExporting(true);
    try {
      await exportXLSX(
        `payroll-${month}.xlsx`,
        'Payroll',
        [
          { header: 'Employee',                    key: 'name',     width: 24 },
          { header: 'Role',                        key: 'role',     width: 18 },
          { header: 'Days',                        key: 'days',     width: 9,  align: 'center' },
          { header: `Regular Hrs (≤${stdHours}h)`, key: 'reg',      width: 17, numFmt: '0.00', align: 'right' },
          { header: 'OT 125% Hrs',                 key: 'ot125',    width: 13, numFmt: '0.00', align: 'right', colBg: 'FFFBEB' },
          { header: 'OT 150% Hrs',                 key: 'ot150',    width: 13, numFmt: '0.00', align: 'right', colBg: 'FEF3C7' },
          { header: 'Rate ($/hr)',                  key: 'rate',     width: 12, numFmt: '"$"#,##0.00', align: 'right' },
          { header: 'Regular Pay',                  key: 'rpay',     width: 14, numFmt: '"$"#,##0.00', align: 'right' },
          { header: 'OT 125% Pay',                  key: 'ot125pay', width: 13, numFmt: '"$"#,##0.00', align: 'right', colBg: 'FFFBEB' },
          { header: 'OT 150% Pay',                  key: 'ot150pay', width: 13, numFmt: '"$"#,##0.00', align: 'right', colBg: 'FEF3C7' },
          { header: 'Total Pay',                    key: 'total',    width: 14, numFmt: '"$"#,##0.00', align: 'right' },
        ],
        employees.map((e) => [
          e.fullName,
          e.employeeRole ?? 'Employee',
          e.daysWorked,
          parseFloat((e.regularMins / 60).toFixed(2)),
          parseFloat((e.ot125Mins   / 60).toFixed(2)),
          parseFloat((e.ot150Mins   / 60).toFixed(2)),
          e.hourlyRate ?? '',
          e.regularPay ?? '',
          e.ot125Pay   ?? '',
          e.ot150Pay   ?? '',
          e.pay        ?? '',
        ]),
        {
          label: 'TOTAL',
          values: [
            '',
            employees.reduce((s, e) => s + e.daysWorked, 0),
            parseFloat((employees.reduce((s, e) => s + e.regularMins, 0) / 60).toFixed(2)),
            parseFloat((employees.reduce((s, e) => s + e.ot125Mins,   0) / 60).toFixed(2)),
            parseFloat((employees.reduce((s, e) => s + e.ot150Mins,   0) / 60).toFixed(2)),
            '', '', '', '',
            parseFloat(totalPay.toFixed(2)),
          ],
        },
        {
          businessName,
          reportTitle: 'Payroll Report',
          period:      fmtMonth(month),
          logoBase64:  APP_LOGO_BASE64 ?? undefined,
        },
        [
          { label: 'HOURS', fromKey: 'reg',   toKey: 'ot150',    bg: 'DBEAFE' },
          { label: 'PAY',   fromKey: 'rpay',  toKey: 'total',    bg: 'D1FAE5' },
        ],
      );
    } catch {
      Alert.alert('Error', 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const totalHours = employees.reduce((s, e) => s + e.totalMinutes, 0);
  const totalOT    = employees.reduce((s, e) => s + e.ot125Mins + e.ot150Mins, 0);

  const renderRow = ({ item }: { item: PayrollEmployee }) => {
    const isOpen   = expanded === item.employeeId;
    const hasOT    = item.ot125Mins > 0 || item.ot150Mins > 0;
    const hasRate  = item.hourlyRate != null;

    return (
      <TouchableOpacity
        style={[styles.row, !item.isActive && styles.rowInactive]}
        onPress={() => setExpanded(isOpen ? null : item.employeeId)}
        activeOpacity={0.8}
      >
        {/* ── Main row ── */}
        <View style={styles.rowMain}>
          <Avatar name={item.fullName} size={40} />
          <View style={styles.rowInfo}>
            <Text style={styles.rowName}>{item.fullName}</Text>
            <Text style={styles.rowRole}>{item.employeeRole || 'Employee'}</Text>
            <View style={styles.rowBadges}>
              <Text style={styles.badge}>{fmtMinutes(item.totalMinutes)}</Text>
              <Text style={styles.badge}>{item.daysWorked}d</Text>
              {hasOT && <Text style={[styles.badge, styles.badgeOT]}>OT</Text>}
            </View>
          </View>
          <View style={styles.rowRight}>
            {hasRate ? (
              <Text style={styles.rowPay}>${item.pay!.toFixed(2)}</Text>
            ) : (
              <Text style={styles.rowNoRate}>No rate</Text>
            )}
            <Ionicons
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={Colors.textMuted}
              style={{ marginTop: 4 }}
            />
          </View>
        </View>

        {/* ── Expanded breakdown ── */}
        {isOpen && (
          <View style={styles.breakdown}>
            <View style={styles.breakdownRow}>
              <Text style={styles.bLabel}>Regular ({stdHours}h/day)</Text>
              <Text style={styles.bValue}>{fmtHours(item.regularMins)}</Text>
              {hasRate && <Text style={styles.bPay}>${item.regularPay!.toFixed(2)}</Text>}
            </View>
            {item.ot125Mins > 0 && (
              <View style={styles.breakdownRow}>
                <Text style={[styles.bLabel, styles.bLabelOT]}>Overtime 125%</Text>
                <Text style={styles.bValue}>{fmtHours(item.ot125Mins)}</Text>
                {hasRate && <Text style={[styles.bPay, styles.bPayOT]}>${item.ot125Pay!.toFixed(2)}</Text>}
              </View>
            )}
            {item.ot150Mins > 0 && (
              <View style={styles.breakdownRow}>
                <Text style={[styles.bLabel, styles.bLabelOT]}>Overtime 150%</Text>
                <Text style={styles.bValue}>{fmtHours(item.ot150Mins)}</Text>
                {hasRate && <Text style={[styles.bPay, styles.bPayOT]}>${item.ot150Pay!.toFixed(2)}</Text>}
              </View>
            )}
            {hasRate && (
              <View style={[styles.breakdownRow, styles.breakdownTotal]}>
                <Text style={styles.bTotalLabel}>Total Pay</Text>
                <Text style={styles.bTotalPay}>${item.pay!.toFixed(2)}</Text>
              </View>
            )}
            {!hasRate && (
              <Text style={styles.noRateNote}>Set an hourly rate in the Employees tab to calculate pay.</Text>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) return <LoadingScreen />;

  return (
    <View style={styles.container}>
      {/* Month navigator */}
      <View style={styles.nav}>
        <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={20} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.navLabel}>{fmtMonth(month)}</Text>
        <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navBtn}>
          <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
        </TouchableOpacity>
        {employees.length > 0 && (
          <TouchableOpacity style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
            {exporting
              ? <ActivityIndicator size="small" color={Colors.primary} />
              : <Ionicons name="download-outline" size={18} color={Colors.primary} />
            }
          </TouchableOpacity>
        )}
      </View>

      {/* Summary strip */}
      <View style={styles.summary}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{employees.filter(e => e.daysWorked > 0).length}</Text>
          <Text style={styles.summaryLabel}>Employees</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{fmtMinutes(totalHours)}</Text>
          <Text style={styles.summaryLabel}>Total Hours</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, totalOT > 0 && { color: '#f59e0b' }]}>{fmtMinutes(totalOT)}</Text>
          <Text style={styles.summaryLabel}>Overtime</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryHighlight]}>
          <Text style={[styles.summaryValue, { color: Colors.white }]}>${totalPay.toFixed(2)}</Text>
          <Text style={[styles.summaryLabel, { color: Colors.primaryLight }]}>Total Pay</Text>
        </View>
      </View>

      <Text style={styles.hint}>Tap an employee to see overtime breakdown</Text>

      <FlatList
        data={employees}
        keyExtractor={(e) => e.employeeId}
        renderItem={renderRow}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />
        }
        ListEmptyComponent={
          <EmptyState icon="cash-outline" message="No employee data for this month." />
        }
        contentContainerStyle={employees.length === 0 ? styles.emptyContainer : { paddingBottom: 32 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  nav: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  navBtn:    { padding: 6 },
  navLabel:  { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: Colors.text },
  exportBtn: { padding: 6, marginLeft: 4 },

  summary: { flexDirection: 'row', gap: 8, padding: 12 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.white, borderRadius: 10, padding: 10, alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  summaryHighlight: { backgroundColor: Colors.primary },
  summaryValue: { fontSize: 15, fontWeight: '700', color: Colors.primary, marginBottom: 2 },
  summaryLabel: { fontSize: 10, color: Colors.textMuted, textAlign: 'center' },

  hint: { fontSize: 11, color: Colors.textMuted, textAlign: 'center', paddingVertical: 6 },

  row: {
    backgroundColor: Colors.white, marginHorizontal: 12, marginBottom: 8,
    borderRadius: 12, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  rowInactive: { opacity: 0.5 },
  rowMain:  { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowInfo:  { flex: 1 },
  rowName:  { fontSize: 14, fontWeight: '600', color: Colors.text },
  rowRole:  { fontSize: 12, color: Colors.primary, fontWeight: '500', marginTop: 1 },
  rowBadges:{ flexDirection: 'row', gap: 6, marginTop: 4 },
  badge:    { fontSize: 11, color: Colors.textMuted, backgroundColor: Colors.background, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeOT:  { color: '#f59e0b', backgroundColor: '#fffbeb' },
  rowRight: { alignItems: 'flex-end' },
  rowPay:   { fontSize: 16, fontWeight: '700', color: Colors.text },
  rowNoRate:{ fontSize: 12, color: Colors.textMuted, fontStyle: 'italic' },

  breakdown: {
    borderTopWidth: 1, borderTopColor: Colors.border,
    backgroundColor: '#f8fafc', padding: 14, gap: 8,
  },
  breakdownRow:  { flexDirection: 'row', alignItems: 'center' },
  bLabel:        { flex: 1, fontSize: 13, color: Colors.textMuted },
  bLabelOT:      { color: '#f59e0b', fontWeight: '500' },
  bValue:        { fontSize: 13, color: Colors.text, width: 60, textAlign: 'right' },
  bPay:          { fontSize: 13, color: Colors.text, width: 70, textAlign: 'right', fontWeight: '500' },
  bPayOT:        { color: '#f59e0b' },
  breakdownTotal:{ borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4, paddingTop: 8 },
  bTotalLabel:   { flex: 1, fontSize: 14, fontWeight: '700', color: Colors.text },
  bTotalPay:     { fontSize: 15, fontWeight: '700', color: Colors.primary },
  noRateNote:    { fontSize: 12, color: Colors.textMuted, fontStyle: 'italic' },

  emptyContainer: { flex: 1, justifyContent: 'center' },
});
