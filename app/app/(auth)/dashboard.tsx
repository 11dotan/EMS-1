import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { businessService } from '../../services/business.service';
import { adminService, AdminStats } from '../../services/admin.service';
import type { Business, AttendanceRecord } from '../../types';
import { getApiError } from '../../utils/apiError';
import { employeeService } from '../../services/employee.service';
import { attendanceService } from '../../services/attendance.service';
import { fmtMinutes, elapsedMinutes } from '../../utils/time';
import { StatCard, LoadingScreen } from '../../components/ui';
import { Colors } from '../../constants/colors';

// ─── Create Business Modal ────────────────────────────────────────────────────
function CreateBusinessModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const { user, setAuth, accessToken, refreshToken } = useAuthStore();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) { setError('Business name is required'); return; }
    setSaving(true);
    setError('');
    try {
      const biz = await businessService.createBusiness({ name: name.trim(), address: address.trim() || undefined });
      // update local store so businessId is known
      if (user && accessToken && refreshToken) {
        useAuthStore.getState().setAuth({ ...user, businessId: biz._id }, accessToken, refreshToken);
      }
      setName('');
      setAddress('');
      onClose();
      onCreated();
    } catch (err: unknown) {
      setError(getApiError(err, 'Failed to create business'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modal}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Create Your Business</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={Colors.text} /></TouchableOpacity>
        </View>
        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
          <Text style={styles.label}>Business Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="My Restaurant" />
          <Text style={styles.label}>Address (optional)</Text>
          <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="123 Main St" />
          <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={handleCreate} disabled={saving}>
            {saving ? <ActivityIndicator color={Colors.white} /> : <Text style={styles.saveBtnText}>Create Business</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── SYSTEM OWNER dashboard ───────────────────────────────────────────────────
function SystemOwnerDashboard() {
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setStats(await adminService.getStats());
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <LoadingScreen />;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
    >
      <Text style={styles.title}>System Dashboard</Text>
      <Text style={styles.subtitle}>Welcome, {user?.fullName}</Text>

      <Text style={styles.sectionTitle}>Platform Overview</Text>
      <View style={styles.grid}>
        <StatCard label="Businesses" value={stats?.businesses ?? 0} icon="business-outline" />
        <StatCard label="Business Owners" value={stats?.businessOwners ?? 0} icon="person-outline" />
      </View>
      <View style={styles.grid}>
        <StatCard label="Total Employees" value={stats?.employees ?? 0} icon="people-outline" />
        <StatCard label="Active Employees" value={stats?.activeEmployees ?? 0} icon="checkmark-circle-outline" />
      </View>
      <View style={styles.grid}>
        <StatCard label="Clocked In Now" value={stats?.clockedInNow ?? 0} icon="log-in-outline" />
      </View>
    </ScrollView>
  );
}

// ─── BUSINESS OWNER dashboard ─────────────────────────────────────────────────
function BusinessDashboard() {
  const { user } = useAuthStore();
  const [business, setBusiness] = useState<Business | null>(null);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [clockedIn, setClockedIn] = useState(0);
  const [hoursWorked, setHoursWorked] = useState('—');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [businesses, employees, attendance] = await Promise.all([
        businessService.getBusinesses(),
        employeeService.getEmployees(),
        attendanceService.getToday(),
      ]);
      setBusiness(businesses[0] ?? null);
      setEmployeeCount(employees.filter((e) => e.isActive).length);
      setClockedIn(attendance.filter((r) => r.status === 'active').length);
      const totalMins = attendance.reduce((sum, r) => sum + r.totalMinutes, 0);
      setHoursWorked(totalMins > 0 ? fmtMinutes(totalMins) : '0m');
    } catch {
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <LoadingScreen />;

  if (!business) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Welcome, {user?.fullName}</Text>
        <View style={styles.setupCard}>
          <Ionicons name="business-outline" size={48} color={Colors.primary} style={{ marginBottom: 12 }} />
          <Text style={styles.setupTitle}>Set up your business</Text>
          <Text style={styles.setupDesc}>Create your business profile to start managing employees and tracking attendance.</Text>
          <TouchableOpacity style={styles.setupBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.setupBtnText}>Create Business</Text>
          </TouchableOpacity>
        </View>
        <CreateBusinessModal visible={showCreate} onClose={() => setShowCreate(false)} onCreated={() => load(true)} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
    >
      <Text style={styles.title}>{business.name}</Text>
      <Text style={styles.subtitle}>Welcome, {user?.fullName}</Text>
      {business.address ? <Text style={styles.address}>{business.address}</Text> : null}

      <View style={styles.grid}>
        <StatCard label="Active Employees" value={employeeCount} icon="people-outline" />
        <StatCard label="Clocked In Today" value={clockedIn} icon="log-in-outline" />
        <StatCard label="Hours Worked" value={hoursWorked} icon="time-outline" />
      </View>
    </ScrollView>
  );
}

// ─── EMPLOYEE dashboard ───────────────────────────────────────────────────────
function EmployeeDashboard() {
  const user = useAuthStore((s) => s.user);
  const [record, setRecord]       = useState<AttendanceRecord | null>(null);
  const [monthMins, setMonthMins] = useState<number | null>(null);
  const [daysWorked, setDaysWorked] = useState<number | null>(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [status, monthly] = await Promise.all([
        attendanceService.getMyStatus(),
        attendanceService.getMyMonthly(),
      ]);
      setRecord(status);
      setMonthMins(monthly.totalMinutes);
      setDaysWorked(monthly.daysWorked);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const statusLabel = record?.status === 'active' ? 'Clocked In' : record ? 'Clocked Out' : 'Clocked Out';
  const statusIcon  = record?.status === 'active' ? 'log-in-outline' : 'log-out-outline';

  const currentSession = record?.sessions?.[record.sessions.length - 1];
  const todayHours = record
    ? fmtMinutes(
        record.status === 'active' && currentSession
          ? record.totalMinutes + elapsedMinutes(currentSession.clockIn)
          : record.totalMinutes
      )
    : '—';

  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long' });

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
    >
      <Text style={styles.title}>My Dashboard</Text>
      <Text style={styles.subtitle}>Hello, {user?.fullName}</Text>
      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.grid}>
            <StatCard label="Status" value={statusLabel} icon={statusIcon} />
            <StatCard label="Today's Hours" value={todayHours} icon="time-outline" />
          </View>
          <Text style={styles.sectionTitle}>{monthLabel}</Text>
          <View style={styles.grid}>
            <StatCard label="Days Worked" value={daysWorked ?? 0} icon="calendar-outline" />
            <StatCard label="Hours This Month" value={monthMins != null ? fmtMinutes(monthMins) : '—'} icon="bar-chart-outline" />
          </View>
        </>
      )}
    </ScrollView>
  );
}

// ─── Role router ─────────────────────────────────────────────────────────────
export default function DashboardScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'SYSTEM_OWNER') return <SystemOwnerDashboard />;
  if (role === 'BUSINESS_OWNER') return <BusinessDashboard />;
  return <EmployeeDashboard />;
}

const styles = StyleSheet.create({
  container: { padding: 20 },
  title: { fontSize: 22, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  subtitle: { fontSize: 14, color: Colors.textMuted, marginBottom: 4 },
  address: { fontSize: 13, color: Colors.textMuted, marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: Colors.textMuted, marginTop: 24, marginBottom: 0, textTransform: 'uppercase', letterSpacing: 0.5 },
  setupCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 28,
    alignItems: 'center', marginTop: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  setupTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, marginBottom: 8 },
  setupDesc: { fontSize: 14, color: Colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  setupBtn: { backgroundColor: Colors.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  setupBtnText: { color: Colors.white, fontWeight: '600', fontSize: 15 },
  modal: { flex: 1, backgroundColor: Colors.white },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 18, fontWeight: '700', color: Colors.text },
  modalBody: { padding: 20 },
  errorBox: { backgroundColor: Colors.errorBg, borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText: { color: Colors.error, fontSize: 13 },
  label: { fontSize: 13, fontWeight: '500', color: Colors.text, marginBottom: 6, marginTop: 4 },
  input: { borderWidth: 1, borderColor: Colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: Colors.text, marginBottom: 12 },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 12, marginBottom: 40 },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: Colors.white, fontWeight: '600', fontSize: 15 },
});
