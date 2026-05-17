import { useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl, Alert,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { businessService } from '../../services/business.service';
import { reportService } from '../../services/report.service';
import type { Business, Employee, DailyReport, MonthlyReport } from '../../types';
import { getApiError } from '../../utils/apiError';
import { fmtMinutes, fmtTime } from '../../utils/time';
import {
  LoadingScreen, EmptyState, ErrorBox,
  PrimaryButton, FormInput, FormLabel, FormSubLabel, ModalSheet, Avatar, SegmentedControl,
} from '../../components/ui';
import { Colors } from '../../constants/colors';

const EMPLOYEE_ROLES = ['Waiter', 'Bartender', 'Shift Manager', 'Cook', 'Cashier', 'Other'];
const emptyEmpForm = { fullName: '', email: '', password: '', employeeRole: '', phone: '' };

const todayStr    = () => new Date().toISOString().split('T')[0];
const currentMonth = () => new Date().toISOString().slice(0, 7);
const shiftDate   = (d: string, days: number) => { const dt = new Date(d + 'T00:00:00'); dt.setDate(dt.getDate() + days); return dt.toISOString().split('T')[0]; };
const shiftMonth  = (ym: string, n: number)   => { const [y, m] = ym.split('-').map(Number); const dt = new Date(y, m - 1 + n); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`; };
const fmtDate     = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fmtMonthLabel = (ym: string) => { const [y, m] = ym.split('-'); return new Date(Number(y), Number(m) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); };

const REPORT_TABS = [{ label: 'Daily', value: 'daily' }, { label: 'Monthly', value: 'monthly' }];

export default function BusinessesScreen() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Create modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm]           = useState({ name: '', address: '', ownerEmail: '', ownerName: '', ownerPassword: '' });
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState('');

  // Edit business modal
  const [editOpen, setEditOpen]           = useState(false);
  const [editBusiness, setEditBusiness]   = useState<Business | null>(null);
  const [editBizForm, setEditBizForm]     = useState({ name: '', address: '' });
  const [editOwnerForm, setEditOwnerForm] = useState({ fullName: '', email: '', password: '' });
  const [editBizSaving, setEditBizSaving] = useState(false);
  const [editBizError, setEditBizError]   = useState('');
  const [editEmployees, setEditEmployees]           = useState<Employee[]>([]);
  const [editEmployeesLoading, setEditEmployeesLoading] = useState(false);

  // Reports inside edit modal
  const [reportTab, setReportTab]       = useState('daily');
  const [reportDate, setReportDate]     = useState(todayStr());
  const [reportMonth, setReportMonth]   = useState(currentMonth());
  const [dailyRpt, setDailyRpt]         = useState<DailyReport | null>(null);
  const [monthlyRpt, setMonthlyRpt]     = useState<MonthlyReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Edit employee modal (nested)
  const [empEditOpen, setEmpEditOpen]     = useState(false);
  const [empEditTarget, setEmpEditTarget] = useState<Employee | null>(null);
  const [empEditForm, setEmpEditForm]     = useState(emptyEmpForm);
  const [empEditSaving, setEmpEditSaving] = useState(false);
  const [empEditError, setEmpEditError]   = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setBusinesses(await businessService.getBusinesses());
    } catch {
      Alert.alert('Error', 'Failed to load businesses');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const loadReport = useCallback(async (businessId: string, tab: string, date: string, month: string) => {
    setReportLoading(true);
    try {
      if (tab === 'daily') {
        setDailyRpt(await reportService.getDailyForBusiness(businessId, date));
      } else {
        setMonthlyRpt(await reportService.getMonthlyForBusiness(businessId, month));
      }
    } catch { /* silently ignore */ } finally {
      setReportLoading(false);
    }
  }, []);

  // ─── Create ───────────────────────────────────────────────────────────────
  const openModal = () => {
    setForm({ name: '', address: '', ownerEmail: '', ownerName: '', ownerPassword: '' });
    setFormError('');
    setModalOpen(true);
  };

  const handleCreate = async () => {
    setFormError('');
    if (!form.name.trim())       { setFormError('Business name is required'); return; }
    if (!form.ownerEmail.trim()) { setFormError('Owner email is required'); return; }
    setSaving(true);
    try {
      await businessService.createBusinessAsAdmin({
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        ownerEmail: form.ownerEmail.trim(),
        ownerName: form.ownerName.trim() || undefined,
        ownerPassword: form.ownerPassword || undefined,
      });
      setModalOpen(false);
      load(true);
    } catch (err: unknown) {
      setFormError(getApiError(err, 'Failed to create business'));
    } finally {
      setSaving(false);
    }
  };

  // ─── Delete ───────────────────────────────────────────────────────────────
  const handleDelete = (business: Business) => {
    Alert.alert(
      'Delete Business',
      `Delete "${business.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await businessService.deleteBusiness(business._id);
              load(true);
            } catch {
              Alert.alert('Error', 'Failed to delete business');
            }
          },
        },
      ],
    );
  };

  // ─── Edit business + owner ────────────────────────────────────────────────
  const openEdit = async (business: Business) => {
    const owner = typeof business.ownerId === 'object' ? business.ownerId : null;
    setEditBusiness(business);
    setEditBizForm({ name: business.name, address: business.address ?? '' });
    setEditOwnerForm({ fullName: owner?.fullName ?? '', email: owner?.email ?? '', password: '' });
    setEditBizError('');
    setEditEmployees([]);
    const today = todayStr();
    const month = currentMonth();
    setReportTab('daily');
    setReportDate(today);
    setReportMonth(month);
    setDailyRpt(null);
    setMonthlyRpt(null);
    setEditOpen(true);
    setEditEmployeesLoading(true);
    try {
      setEditEmployees(await businessService.getBusinessEmployees(business._id));
    } catch {
      /* silently ignore */
    } finally {
      setEditEmployeesLoading(false);
    }
    loadReport(business._id, 'daily', today, month);
  };

  const handleSaveBizOwner = async () => {
    if (!editBusiness) return;
    setEditBizError('');
    if (!editBizForm.name.trim()) { setEditBizError('Business name is required'); return; }
    if (!editOwnerForm.fullName.trim() || !editOwnerForm.email.trim()) {
      setEditBizError('Owner name and email are required'); return;
    }
    setEditBizSaving(true);
    try {
      const ownerId = typeof editBusiness.ownerId === 'object'
        ? editBusiness.ownerId._id
        : (editBusiness.ownerId as string);

      const ownerUpdate: Record<string, string> = {
        fullName: editOwnerForm.fullName.trim(),
        email: editOwnerForm.email.trim(),
      };
      if (editOwnerForm.password) ownerUpdate.password = editOwnerForm.password;

      await Promise.all([
        businessService.updateBusiness(editBusiness._id, {
          name: editBizForm.name.trim(),
          address: editBizForm.address.trim() || undefined,
        }),
        businessService.updateBusinessUser(editBusiness._id, ownerId, ownerUpdate),
      ]);
      setEditOpen(false);
      load(true);
    } catch (err: unknown) {
      setEditBizError(getApiError(err, 'Failed to save changes'));
    } finally {
      setEditBizSaving(false);
    }
  };

  // ─── Edit employee ────────────────────────────────────────────────────────
  const openEmpEdit = (emp: Employee) => {
    setEmpEditTarget(emp);
    setEmpEditForm({
      fullName: emp.fullName,
      email: emp.email,
      password: '',
      employeeRole: emp.employeeRole ?? '',
      phone: emp.phone ?? '',
    });
    setEmpEditError('');
    setEmpEditOpen(true);
  };

  const handleSaveEmployee = async () => {
    if (!editBusiness || !empEditTarget) return;
    setEmpEditError('');
    if (!empEditForm.fullName.trim() || !empEditForm.email.trim()) {
      setEmpEditError('Name and email are required'); return;
    }
    setEmpEditSaving(true);
    try {
      const updates: Record<string, string> = {
        fullName: empEditForm.fullName.trim(),
        email: empEditForm.email.trim(),
        employeeRole: empEditForm.employeeRole,
        phone: empEditForm.phone,
      };
      if (empEditForm.password) updates.password = empEditForm.password;

      await businessService.updateBusinessUser(editBusiness._id, empEditTarget._id, updates);
      setEmpEditOpen(false);
      try {
        setEditEmployees(await businessService.getBusinessEmployees(editBusiness._id));
      } catch { /* ignore */ }
    } catch (err: unknown) {
      setEmpEditError(getApiError(err, 'Failed to save employee'));
    } finally {
      setEmpEditSaving(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  const renderBusiness = ({ item }: { item: Business }) => {
    const owner = typeof item.ownerId === 'object' ? item.ownerId : null;
    return (
      <TouchableOpacity style={styles.card} onPress={() => openEdit(item)} activeOpacity={0.75}>
        <View style={styles.iconWrap}>
          <Ionicons name="business-outline" size={24} color={Colors.primary} />
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{item.name}</Text>
          {owner && <Text style={styles.owner}>{owner.fullName} · {owner.email}</Text>}
          {item.address ? <Text style={styles.detail}>{item.address}</Text> : null}
          {item.workingHours ? (
            <Text style={styles.hours}>{item.workingHours.open} – {item.workingHours.close}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="trash-outline" size={18} color={Colors.error} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) return <LoadingScreen />;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.count}>{businesses.length} {businesses.length === 1 ? 'business' : 'businesses'}</Text>
        <TouchableOpacity style={styles.createBtn} onPress={openModal}>
          <Ionicons name="add" size={18} color={Colors.white} />
          <Text style={styles.createBtnText}>Create</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={businesses}
        keyExtractor={(b) => b._id}
        renderItem={renderBusiness}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
        ListEmptyComponent={
          <EmptyState icon="business-outline" message="No businesses registered yet." />
        }
        contentContainerStyle={businesses.length === 0 ? styles.emptyContainer : { paddingBottom: 20 }}
      />

      {/* ── Create Modal ── */}
      <ModalSheet visible={modalOpen} onClose={() => setModalOpen(false)} title="New Business">
        <ErrorBox message={formError} />

        <FormLabel>Business Name *</FormLabel>
        <FormInput
          value={form.name}
          onChangeText={(v) => { setForm((p) => ({ ...p, name: v })); setFormError(''); }}
          placeholder="e.g. Demo Restaurant"
          autoCapitalize="words"
        />

        <FormLabel>Address</FormLabel>
        <FormInput
          value={form.address}
          onChangeText={(v) => setForm((p) => ({ ...p, address: v }))}
          placeholder="e.g. 123 Main St"
        />

        <FormLabel>Owner Email *</FormLabel>
        <FormSubLabel>Enter existing Business Owner email, or a new email to create an account</FormSubLabel>
        <FormInput
          value={form.ownerEmail}
          onChangeText={(v) => { setForm((p) => ({ ...p, ownerEmail: v })); setFormError(''); }}
          placeholder="owner@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <FormLabel>Owner Full Name</FormLabel>
        <FormSubLabel>Required only when creating a new account</FormSubLabel>
        <FormInput
          value={form.ownerName}
          onChangeText={(v) => setForm((p) => ({ ...p, ownerName: v }))}
          placeholder="e.g. John Smith"
          autoCapitalize="words"
        />

        <FormLabel>Temporary Password</FormLabel>
        <FormSubLabel>Required only when creating a new account (min 6 chars)</FormSubLabel>
        <FormInput
          value={form.ownerPassword}
          onChangeText={(v) => setForm((p) => ({ ...p, ownerPassword: v }))}
          placeholder="••••••"
          secureTextEntry
        />

        <PrimaryButton label="Create Business" onPress={handleCreate} loading={saving} style={styles.submitBtn} />
      </ModalSheet>

      {/* ── Edit Business Modal ── */}
      <ModalSheet visible={editOpen} onClose={() => setEditOpen(false)} title="Edit Business">
        <ErrorBox message={editBizError} />

        <Text style={styles.sectionHeader}>BUSINESS</Text>
        <FormLabel>Business Name *</FormLabel>
        <FormInput
          value={editBizForm.name}
          onChangeText={(v) => { setEditBizForm((p) => ({ ...p, name: v })); setEditBizError(''); }}
          placeholder="e.g. Demo Restaurant"
          autoCapitalize="words"
        />
        <FormLabel>Address</FormLabel>
        <FormInput
          value={editBizForm.address}
          onChangeText={(v) => setEditBizForm((p) => ({ ...p, address: v }))}
          placeholder="e.g. 123 Main St"
        />

        <View style={styles.divider} />

        <Text style={styles.sectionHeader}>OWNER</Text>
        <FormLabel>Full Name *</FormLabel>
        <FormInput
          value={editOwnerForm.fullName}
          onChangeText={(v) => { setEditOwnerForm((p) => ({ ...p, fullName: v })); setEditBizError(''); }}
          placeholder="John Smith"
          autoCapitalize="words"
        />
        <FormLabel>Email *</FormLabel>
        <FormInput
          value={editOwnerForm.email}
          onChangeText={(v) => { setEditOwnerForm((p) => ({ ...p, email: v })); setEditBizError(''); }}
          placeholder="owner@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <FormLabel>New Password</FormLabel>
        <FormSubLabel>Leave blank to keep unchanged</FormSubLabel>
        <FormInput
          value={editOwnerForm.password}
          onChangeText={(v) => setEditOwnerForm((p) => ({ ...p, password: v }))}
          placeholder="••••••"
          secureTextEntry
        />

        <PrimaryButton
          label="Save Business & Owner"
          onPress={handleSaveBizOwner}
          loading={editBizSaving}
          style={styles.saveBtn}
        />

        <View style={styles.divider} />

        <View style={styles.employeesSectionRow}>
          <Text style={styles.sectionHeader}>
            EMPLOYEES{editEmployees.length > 0 ? ` (${editEmployees.length})` : ''}
          </Text>
          {editEmployeesLoading && <ActivityIndicator size="small" color={Colors.primary} />}
        </View>

        {!editEmployeesLoading && editEmployees.length === 0 && (
          <Text style={styles.noEmployees}>No employees in this business.</Text>
        )}

        {editEmployees.map((emp) => (
          <View key={emp._id} style={styles.empRow}>
            <Avatar name={emp.fullName} size={38} />
            <View style={styles.empInfo}>
              <Text style={styles.empName}>{emp.fullName}</Text>
              <Text style={styles.empMeta}>{emp.employeeRole || 'Employee'} · {emp.email}</Text>
            </View>
            <TouchableOpacity style={styles.empEditBtn} onPress={() => openEmpEdit(emp)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="pencil-outline" size={16} color={Colors.primary} />
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.divider} />

        <Text style={styles.sectionHeader}>REPORTS</Text>

        <SegmentedControl
          options={REPORT_TABS}
          value={reportTab}
          onChange={(tab) => {
            setReportTab(tab);
            if (editBusiness) loadReport(editBusiness._id, tab, reportDate, reportMonth);
          }}
        />

        {/* Date / month navigator */}
        {reportTab === 'daily' ? (
          <View style={styles.reportNav}>
            <TouchableOpacity onPress={() => {
              const d = shiftDate(reportDate, -1);
              setReportDate(d);
              if (editBusiness) loadReport(editBusiness._id, 'daily', d, reportMonth);
            }}>
              <Ionicons name="chevron-back" size={22} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.reportNavLabel}>{fmtDate(reportDate)}</Text>
            <TouchableOpacity
              disabled={reportDate >= todayStr()}
              onPress={() => {
                if (reportDate >= todayStr()) return;
                const d = shiftDate(reportDate, 1);
                setReportDate(d);
                if (editBusiness) loadReport(editBusiness._id, 'daily', d, reportMonth);
              }}
            >
              <Ionicons name="chevron-forward" size={22} color={reportDate >= todayStr() ? Colors.border : Colors.primary} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.reportNav}>
            <TouchableOpacity onPress={() => {
              const m = shiftMonth(reportMonth, -1);
              setReportMonth(m);
              if (editBusiness) loadReport(editBusiness._id, 'monthly', reportDate, m);
            }}>
              <Ionicons name="chevron-back" size={22} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.reportNavLabel}>{fmtMonthLabel(reportMonth)}</Text>
            <TouchableOpacity
              disabled={reportMonth >= currentMonth()}
              onPress={() => {
                if (reportMonth >= currentMonth()) return;
                const m = shiftMonth(reportMonth, 1);
                setReportMonth(m);
                if (editBusiness) loadReport(editBusiness._id, 'monthly', reportDate, m);
              }}
            >
              <Ionicons name="chevron-forward" size={22} color={reportMonth >= currentMonth() ? Colors.border : Colors.primary} />
            </TouchableOpacity>
          </View>
        )}

        {reportLoading && (
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 16 }} />
        )}

        {/* Daily report */}
        {!reportLoading && reportTab === 'daily' && dailyRpt && (
          <>
            <View style={styles.reportSummaryRow}>
              <View style={styles.reportSummaryCard}>
                <Text style={styles.reportSummaryValue}>{dailyRpt.summary.present}</Text>
                <Text style={styles.reportSummaryLabel}>Present</Text>
              </View>
              <View style={styles.reportSummaryCard}>
                <Text style={[styles.reportSummaryValue, dailyRpt.summary.absent > 0 && { color: Colors.error }]}>
                  {dailyRpt.summary.absent}
                </Text>
                <Text style={styles.reportSummaryLabel}>Absent</Text>
              </View>
              <View style={styles.reportSummaryCard}>
                <Text style={styles.reportSummaryValue}>{fmtMinutes(dailyRpt.summary.totalMinutes)}</Text>
                <Text style={styles.reportSummaryLabel}>Total Hours</Text>
              </View>
            </View>

            {dailyRpt.attendance.map((rec) => {
              const emp = typeof rec.employeeId === 'object' ? rec.employeeId : null;
              return (
                <View key={rec._id} style={styles.reportCard}>
                  <View style={styles.reportCardLeft}>
                    <Avatar name={emp?.fullName ?? '?'} size={36} />
                    <View>
                      <Text style={styles.reportCardName}>{emp?.fullName ?? '—'}</Text>
                      <Text style={styles.reportCardSub}>{emp?.employeeRole ?? 'Employee'}</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.reportCardSub}>
                      {fmtTime(rec.clockIn)}{rec.clockOut ? ` → ${fmtTime(rec.clockOut)}` : ' (active)'}
                    </Text>
                    {rec.workedMinutes !== undefined && (
                      <Text style={styles.reportCardHours}>{fmtMinutes(rec.workedMinutes)}</Text>
                    )}
                  </View>
                </View>
              );
            })}

            {dailyRpt.absent.map((emp) => (
              <View key={emp._id} style={[styles.reportCard, { opacity: 0.6 }]}>
                <View style={styles.reportCardLeft}>
                  <Avatar name={emp.fullName} size={36} />
                  <View>
                    <Text style={styles.reportCardName}>{emp.fullName}</Text>
                    <Text style={styles.reportCardSub}>{emp.employeeRole ?? 'Employee'}</Text>
                  </View>
                </View>
                <View style={styles.absentBadge}>
                  <Text style={styles.absentBadgeText}>Absent</Text>
                </View>
              </View>
            ))}

            {dailyRpt.attendance.length === 0 && dailyRpt.absent.length === 0 && (
              <Text style={styles.noEmployees}>No data for this day.</Text>
            )}
          </>
        )}

        {/* Monthly report */}
        {!reportLoading && reportTab === 'monthly' && monthlyRpt && (
          <>
            {monthlyRpt.employees.length === 0 ? (
              <Text style={styles.noEmployees}>No data for this month.</Text>
            ) : monthlyRpt.employees.map((row) => (
              <View key={row.employee._id} style={styles.reportCard}>
                <View style={styles.reportCardLeft}>
                  <Avatar name={row.employee.fullName} size={36} />
                  <View>
                    <Text style={styles.reportCardName}>{row.employee.fullName}</Text>
                    <Text style={styles.reportCardSub}>{row.employee.employeeRole ?? 'Employee'}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.reportCardHours}>{fmtMinutes(row.totalMinutes)}</Text>
                  <Text style={styles.reportCardSub}>{row.daysWorked} {row.daysWorked === 1 ? 'day' : 'days'}</Text>
                </View>
              </View>
            ))}
          </>
        )}

        <View style={{ height: 40 }} />
      </ModalSheet>

      {/* ── Edit Employee Modal (nested) ── */}
      <ModalSheet visible={empEditOpen} onClose={() => setEmpEditOpen(false)} title="Edit Employee">
        <ErrorBox message={empEditError} />

        <FormLabel>Full Name *</FormLabel>
        <FormInput
          value={empEditForm.fullName}
          onChangeText={(v) => setEmpEditForm((p) => ({ ...p, fullName: v }))}
          placeholder="Jane Smith"
          autoCapitalize="words"
        />
        <FormLabel>Email *</FormLabel>
        <FormInput
          value={empEditForm.email}
          onChangeText={(v) => setEmpEditForm((p) => ({ ...p, email: v }))}
          placeholder="jane@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <FormLabel>New Password</FormLabel>
        <FormSubLabel>Leave blank to keep unchanged</FormSubLabel>
        <FormInput
          value={empEditForm.password}
          onChangeText={(v) => setEmpEditForm((p) => ({ ...p, password: v }))}
          placeholder="••••••"
          secureTextEntry
        />

        <FormLabel>Role</FormLabel>
        <View style={styles.roleGrid}>
          {EMPLOYEE_ROLES.map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.roleChip, empEditForm.employeeRole === r && styles.roleChipActive]}
              onPress={() => setEmpEditForm((p) => ({ ...p, employeeRole: p.employeeRole === r ? '' : r }))}
            >
              <Text style={[styles.roleChipText, empEditForm.employeeRole === r && styles.roleChipTextActive]}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FormLabel>Phone</FormLabel>
        <FormInput
          value={empEditForm.phone}
          onChangeText={(v) => setEmpEditForm((p) => ({ ...p, phone: v }))}
          placeholder="+1 555 000 0000"
          keyboardType="phone-pad"
        />

        <PrimaryButton label="Save Employee" onPress={handleSaveEmployee} loading={empEditSaving} style={styles.submitBtn} />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: Colors.background, padding: 16 },
  headerRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  count:        { fontSize: 13, color: Colors.textMuted, fontWeight: '500' },
  createBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  createBtnText:{ color: Colors.white, fontWeight: '600', fontSize: 14 },
  card: {
    backgroundColor: Colors.white, borderRadius: 12, padding: 16, marginBottom: 10,
    flexDirection: 'row', alignItems: 'flex-start', gap: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  iconWrap:    { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  info:        { flex: 1 },
  name:        { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  owner:       { fontSize: 12, color: Colors.textMuted, marginBottom: 2 },
  detail:      { fontSize: 12, color: Colors.textMuted, marginBottom: 2 },
  hours:       { fontSize: 12, color: Colors.primary, fontWeight: '500' },
  deleteBtn:   { padding: 4 },
  emptyContainer: { flex: 1, justifyContent: 'center' },
  submitBtn:   { marginTop: 12, marginBottom: 40 },
  saveBtn:     { marginTop: 12, marginBottom: 8 },

  // Edit modal
  sectionHeader:      { fontSize: 11, fontWeight: '700', color: Colors.textMuted, letterSpacing: 0.8, marginBottom: 12, marginTop: 4 },
  divider:            { height: 1, backgroundColor: Colors.border, marginVertical: 20 },
  employeesSectionRow:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, marginTop: 4 },
  noEmployees:        { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 16 },
  empRow:             { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  empInfo:            { flex: 1 },
  empName:            { fontSize: 14, fontWeight: '600', color: Colors.text },
  empMeta:            { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  empEditBtn:         { padding: 6, backgroundColor: Colors.primaryLight, borderRadius: 8 },

  // Role chips
  roleGrid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  roleChip:         { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.white },
  roleChipActive:   { backgroundColor: Colors.primary, borderColor: Colors.primary },
  roleChipText:     { fontSize: 13, color: Colors.text },
  roleChipTextActive: { color: Colors.white, fontWeight: '500' },

  // Reports
  reportNav:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  reportNavLabel:     { fontSize: 14, fontWeight: '600', color: Colors.text },
  reportSummaryRow:   { flexDirection: 'row', gap: 8, marginBottom: 12 },
  reportSummaryCard:  { flex: 1, backgroundColor: Colors.primaryLight, borderRadius: 10, padding: 12, alignItems: 'center' },
  reportSummaryValue: { fontSize: 20, fontWeight: '700', color: Colors.primary },
  reportSummaryLabel: { fontSize: 10, color: Colors.primary, marginTop: 2 },
  reportCard:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: Colors.white, borderRadius: 10, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: Colors.border },
  reportCardLeft:     { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  reportCardName:     { fontSize: 13, fontWeight: '600', color: Colors.text },
  reportCardSub:      { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  reportCardHours:    { fontSize: 13, fontWeight: '700', color: Colors.primary },
  absentBadge:        { backgroundColor: '#fee2e2', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  absentBadgeText:    { fontSize: 11, color: Colors.error, fontWeight: '600' },
});
