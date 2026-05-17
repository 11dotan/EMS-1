import { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert, RefreshControl, TextInput,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { employeeService } from '../../services/employee.service';
import type { Employee, CreateEmployeeData } from '../../types';
import { getApiError } from '../../utils/apiError';
import {
  LoadingScreen, EmptyState, ErrorBox,
  PrimaryButton, FormInput, FormLabel, Avatar, ModalSheet,
} from '../../components/ui';
import { Colors } from '../../constants/colors';

const EMPLOYEE_ROLES = ['Waiter', 'Bartender', 'Shift Manager', 'Cook', 'Cashier', 'Other'];

const emptyForm = { fullName: '', email: '', password: '', employeeRole: '', phone: '', hourlyRate: '' };

type FilterStatus = 'all' | 'active' | 'inactive';

export default function EmployeesScreen() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('active');
  const [modalVisible, setModalVisible] = useState(false);
  const [editTarget, setEditTarget] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await employeeService.getEmployees();
      setEmployees(data);
    } catch {
      Alert.alert('Error', 'Failed to load employees');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openAdd = () => {
    setEditTarget(null);
    setForm(emptyForm);
    setError('');
    setModalVisible(true);
  };

  const openEdit = (emp: Employee) => {
    setEditTarget(emp);
    setForm({ fullName: emp.fullName, email: emp.email, password: '', employeeRole: emp.employeeRole ?? '', phone: emp.phone ?? '', hourlyRate: emp.hourlyRate != null ? String(emp.hourlyRate) : '' });
    setError('');
    setModalVisible(true);
  };

  const closeModal = () => { setModalVisible(false); setEditTarget(null); };

  const handleSave = async () => {
    setError('');
    if (!form.fullName.trim() || !form.email.trim()) {
      setError('Full name and email are required');
      return;
    }
    if (!editTarget && !form.password.trim()) {
      setError('Password is required for new employees');
      return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        const updates: Record<string, unknown> = {
          fullName: form.fullName,
          email: form.email,
          employeeRole: form.employeeRole,
          phone: form.phone,
          hourlyRate: form.hourlyRate !== '' ? Number(form.hourlyRate) : '',
        };
        if (form.password) updates.password = form.password;
        await employeeService.updateEmployee(editTarget._id, updates);
      } else {
        const payload: CreateEmployeeData = {
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          employeeRole: form.employeeRole || undefined,
          phone: form.phone || undefined,
          hourlyRate: form.hourlyRate !== '' ? Number(form.hourlyRate) : undefined,
        };
        await employeeService.createEmployee(payload);
      }
      closeModal();
      load(true);
    } catch (err: unknown) {
      setError(getApiError(err, 'Failed to save employee'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (emp: Employee) => {
    Alert.alert(
      'Deactivate Employee',
      `Deactivate ${emp.fullName}? They will no longer be able to clock in.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate', style: 'destructive',
          onPress: async () => {
            try {
              await employeeService.deleteEmployee(emp._id);
              load(true);
            } catch {
              Alert.alert('Error', 'Failed to deactivate employee');
            }
          },
        },
      ]
    );
  };

  const renderEmployee = ({ item }: { item: Employee }) => (
    <View style={[styles.card, !item.isActive && styles.cardInactive]}>
      <View style={styles.cardMain}>
        <Avatar name={item.fullName} size={44} />
        <View style={styles.cardInfo}>
          <View style={styles.cardRow}>
            <Text style={styles.cardName}>{item.fullName}</Text>
            {!item.isActive && (
              <View style={styles.inactiveBadge}>
                <Text style={styles.inactiveBadgeText}>Inactive</Text>
              </View>
            )}
          </View>
          <Text style={styles.cardRole}>{item.employeeRole || 'Employee'}</Text>
          <Text style={styles.cardEmail}>{item.email}</Text>
          {item.phone ? <Text style={styles.cardPhone}>{item.phone}</Text> : null}
          {item.hourlyRate != null ? <Text style={styles.cardRate}>${item.hourlyRate.toFixed(2)}/hr</Text> : null}
        </View>
      </View>
      {item.isActive && (
        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openEdit(item)}>
            <Ionicons name="pencil-outline" size={18} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(item)}>
            <Ionicons name="person-remove-outline" size={18} color={Colors.error} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const filtered = employees.filter((e) => {
    const matchesSearch =
      !search.trim() ||
      e.fullName.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase()) ||
      (e.employeeRole ?? '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'active' && e.isActive) ||
      (filterStatus === 'inactive' && !e.isActive);
    return matchesSearch && matchesStatus;
  });

  if (loading) return <LoadingScreen />;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.count}>{employees.filter(e => e.isActive).length} active employees</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Ionicons name="person-add-outline" size={16} color={Colors.white} />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={16} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, email or role…"
          placeholderTextColor={Colors.textMuted}
          clearButtonMode="while-editing"
          autoCapitalize="none"
        />
      </View>

      <View style={styles.filterRow}>
        {(['all', 'active', 'inactive'] as FilterStatus[]).map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.filterChip, filterStatus === s && styles.filterChipActive]}
            onPress={() => setFilterStatus(s)}
          >
            <Text style={[styles.filterChipText, filterStatus === s && styles.filterChipTextActive]}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(e) => e._id}
        renderItem={renderEmployee}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
        ListEmptyComponent={
          <EmptyState icon="people-outline" message="No employees yet. Tap Add to create one." />
        }
        contentContainerStyle={employees.length === 0 ? styles.emptyContainer : { paddingBottom: 20 }}
      />

      <ModalSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editTarget ? 'Edit Employee' : 'New Employee'}
      >
        <ErrorBox message={error} />

        <FormLabel>Full Name *</FormLabel>
        <FormInput value={form.fullName} onChangeText={(v) => setForm({ ...form, fullName: v })} placeholder="Jane Smith" />

        <FormLabel>Email *</FormLabel>
        <FormInput value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} placeholder="jane@example.com" keyboardType="email-address" autoCapitalize="none" />

        <FormLabel>{editTarget ? 'New Password (leave blank to keep)' : 'Password *'}</FormLabel>
        <FormInput value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} placeholder="••••••••" secureTextEntry />

        <FormLabel>Role</FormLabel>
        <View style={styles.roleGrid}>
          {EMPLOYEE_ROLES.map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.roleChip, form.employeeRole === r && styles.roleChipActive]}
              onPress={() => setForm({ ...form, employeeRole: form.employeeRole === r ? '' : r })}
            >
              <Text style={[styles.roleChipText, form.employeeRole === r && styles.roleChipTextActive]}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FormLabel>Phone</FormLabel>
        <FormInput value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="+1 555 000 0000" keyboardType="phone-pad" />

        <FormLabel>Hourly Rate ($)</FormLabel>
        <FormInput
          value={form.hourlyRate}
          onChangeText={(v) => setForm({ ...form, hourlyRate: v.replace(/[^0-9.]/g, '') })}
          placeholder="e.g. 15.00"
          keyboardType="decimal-pad"
        />

        <PrimaryButton
          label={editTarget ? 'Save Changes' : 'Create Employee'}
          onPress={handleSave}
          loading={saving}
          style={styles.submitBtn}
        />
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  count: { fontSize: 13, color: Colors.textMuted, fontWeight: '500' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  addBtnText: { color: Colors.white, fontWeight: '600', fontSize: 14 },
  card: { backgroundColor: Colors.white, borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardInactive: { opacity: 0.55 },
  cardMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardInfo: { flex: 1 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  cardName: { fontSize: 15, fontWeight: '600', color: Colors.text },
  inactiveBadge: { backgroundColor: '#fee2e2', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  inactiveBadgeText: { fontSize: 10, color: Colors.error, fontWeight: '600' },
  cardRole: { fontSize: 12, color: Colors.primary, fontWeight: '500', marginBottom: 2 },
  cardEmail: { fontSize: 12, color: Colors.textMuted },
  cardPhone: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  cardRate:  { fontSize: 12, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 10 },
  actionBtn: { padding: 6 },
  emptyContainer: { flex: 1, justifyContent: 'center' },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  roleChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.white },
  roleChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  roleChipText: { fontSize: 13, color: Colors.text },
  roleChipTextActive: { color: Colors.white, fontWeight: '500' },
  submitBtn: { marginTop: 12, marginBottom: 40 },
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 10, marginBottom: 10 },
  searchIcon: { marginRight: 6 },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 14, color: Colors.text },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.white },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontSize: 13, color: Colors.text },
  filterChipTextActive: { color: Colors.white, fontWeight: '600' },
});
