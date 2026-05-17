import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { authService } from '../../services/auth.service';
import { businessService } from '../../services/business.service';
import type { Business } from '../../types';
import { getApiError } from '../../utils/apiError';
import { SuccessBox, ErrorBox } from '../../components/ui';
import { Colors } from '../../constants/colors';

export default function ProfileScreen() {
  const { user, updateUser, logout } = useAuthStore();

  const [nameForm, setNameForm]   = useState({ fullName: user?.fullName ?? '' });
  const [pwForm, setPwForm]       = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingName, setSavingName]   = useState(false);
  const [savingPw, setSavingPw]       = useState(false);
  const [nameError, setNameError]     = useState('');
  const [pwError, setPwError]         = useState('');
  const [nameSuccess, setNameSuccess] = useState(false);
  const [pwSuccess, setPwSuccess]     = useState(false);

  const isBusinessOwner = user?.role === 'BUSINESS_OWNER';
  const [business, setBusiness]         = useState<Business | null>(null);
  const [bizForm, setBizForm]           = useState({ name: '', address: '', workWeekDays: 6 as 5 | 6, standardDayHours: '8' });
  const [savingBiz, setSavingBiz]       = useState(false);
  const [bizError, setBizError]         = useState('');
  const [bizSuccess, setBizSuccess]     = useState(false);

  const isEmployee = user?.role === 'EMPLOYEE';
  const [empBusinessName, setEmpBusinessName] = useState('');
  const [loadingBiz, setLoadingBiz]           = useState(false);
  const [phoneForm, setPhoneForm]             = useState({ phone: user?.phone ?? '' });
  const [savingPhone, setSavingPhone]         = useState(false);
  const [phoneError, setPhoneError]           = useState('');
  const [phoneSuccess, setPhoneSuccess]       = useState(false);

  useFocusEffect(useCallback(() => {
    if (!isBusinessOwner) return;
    businessService.getBusinesses().then((list) => {
      const biz = list[0] ?? null;
      setBusiness(biz);
      setBizForm({
        name:             biz?.name    ?? '',
        address:          biz?.address ?? '',
        workWeekDays:     (biz?.workWeekDays ?? 6) as 5 | 6,
        standardDayHours: String(biz?.standardDayHours ?? 8),
      });
    }).catch(() => null);
  }, [isBusinessOwner]));

  useFocusEffect(useCallback(() => {
    if (!isEmployee) return;
    setLoadingBiz(true);
    businessService.getMyBusiness()
      .then((biz) => setEmpBusinessName(biz.name))
      .catch(() => setEmpBusinessName(''))
      .finally(() => setLoadingBiz(false));
  }, [isEmployee]));

  // ── Save name ────────────────────────────────────────────────────────────────
  const handleSaveName = async () => {
    setNameError('');
    setNameSuccess(false);
    if (!nameForm.fullName.trim()) { setNameError('Name cannot be empty'); return; }
    if (nameForm.fullName.trim() === user?.fullName) { setNameError('No change detected'); return; }

    setSavingName(true);
    try {
      const updated = await authService.updateProfile({ fullName: nameForm.fullName.trim() });
      updateUser({ fullName: updated.fullName });
      setNameSuccess(true);
    } catch (err: unknown) {
      setNameError(getApiError(err, 'Failed to update name'));
    } finally {
      setSavingName(false);
    }
  };

  // ── Save password ─────────────────────────────────────────────────────────────
  const handleSavePassword = async () => {
    setPwError('');
    setPwSuccess(false);
    if (!pwForm.currentPassword) { setPwError('Enter your current password'); return; }
    if (!pwForm.newPassword) { setPwError('Enter a new password'); return; }
    if (pwForm.newPassword.length < 6) { setPwError('New password must be at least 6 characters'); return; }
    if (pwForm.newPassword !== pwForm.confirmPassword) { setPwError('Passwords do not match'); return; }

    setSavingPw(true);
    try {
      await authService.updateProfile({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwSuccess(true);
    } catch (err: unknown) {
      setPwError(getApiError(err, 'Failed to update password'));
    } finally {
      setSavingPw(false);
    }
  };

  // ── Save phone ────────────────────────────────────────────────────────────────
  const handleSavePhone = async () => {
    setPhoneError('');
    setPhoneSuccess(false);
    setSavingPhone(true);
    try {
      const updated = await authService.updateProfile({ phone: phoneForm.phone.trim() || undefined });
      updateUser({ phone: updated.phone });
      setPhoneSuccess(true);
    } catch (err: unknown) {
      setPhoneError(getApiError(err, 'Failed to update phone'));
    } finally {
      setSavingPhone(false);
    }
  };

  // ── Save business ─────────────────────────────────────────────────────────────
  const handleSaveBusiness = async () => {
    setBizError('');
    setBizSuccess(false);
    if (!bizForm.name.trim()) { setBizError('Business name is required'); return; }
    if (!business) return;
    setSavingBiz(true);
    try {
      const hours = parseFloat(bizForm.standardDayHours);
      if (isNaN(hours) || hours < 1 || hours > 16) { setBizError('Standard day hours must be between 1 and 16'); return; }
      const updated = await businessService.updateBusiness(business._id, {
        name:             bizForm.name.trim(),
        address:          bizForm.address.trim() || undefined,
        workWeekDays:     bizForm.workWeekDays,
        standardDayHours: hours,
      });
      setBusiness(updated);
      setBizSuccess(true);
    } catch (err: unknown) {
      setBizError(getApiError(err, 'Failed to update business'));
    } finally {
      setSavingBiz(false);
    }
  };

  // ── Logout ───────────────────────────────────────────────────────────────────
  const handleLogout = () => {
    authService.logout().catch(() => null);
    logout();
    router.replace('/login');
  };

  const roleLabel: Record<string, string> = {
    BUSINESS_OWNER: 'Business Owner',
    EMPLOYEE:       'Employee',
    SYSTEM_OWNER:   'System Owner',
  };

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── Avatar + role ── */}
      <View style={s.avatarSection}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>
            {user?.fullName?.charAt(0).toUpperCase() ?? '?'}
          </Text>
        </View>
        <Text style={s.roleLabel}>{roleLabel[user?.role ?? ''] ?? user?.role}</Text>
        <Text style={s.emailLabel}>{user?.email}</Text>
      </View>

      {/* ── Name ── */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Display Name</Text>

        <ErrorBox message={nameError} />
        <SuccessBox message={nameSuccess ? 'Name updated!' : ''} />

        <Text style={s.label}>Full Name</Text>
        <TextInput
          style={s.input}
          value={nameForm.fullName}
          onChangeText={(v) => { setNameForm({ fullName: v }); setNameSuccess(false); setNameError(''); }}
          placeholder="Your full name"
          autoCapitalize="words"
        />

        <TouchableOpacity
          style={[s.btn, savingName && s.btnDisabled]}
          onPress={handleSaveName}
          disabled={savingName}
        >
          {savingName
            ? <ActivityIndicator color={Colors.white} size="small" />
            : <Text style={s.btnText}>Save Name</Text>}
        </TouchableOpacity>
      </View>

      {/* ── Password ── */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Change Password</Text>

        <ErrorBox message={pwError} />
        <SuccessBox message={pwSuccess ? 'Password updated!' : ''} />

        <Text style={s.label}>Current Password</Text>
        <TextInput
          style={s.input}
          value={pwForm.currentPassword}
          onChangeText={(v) => { setPwForm((p) => ({ ...p, currentPassword: v })); setPwSuccess(false); setPwError(''); }}
          placeholder="••••••••"
          secureTextEntry
        />

        <Text style={s.label}>New Password</Text>
        <TextInput
          style={s.input}
          value={pwForm.newPassword}
          onChangeText={(v) => { setPwForm((p) => ({ ...p, newPassword: v })); setPwSuccess(false); setPwError(''); }}
          placeholder="Min 6 characters"
          secureTextEntry
        />

        <Text style={s.label}>Confirm New Password</Text>
        <TextInput
          style={s.input}
          value={pwForm.confirmPassword}
          onChangeText={(v) => { setPwForm((p) => ({ ...p, confirmPassword: v })); setPwSuccess(false); setPwError(''); }}
          placeholder="Repeat new password"
          secureTextEntry
        />

        <TouchableOpacity
          style={[s.btn, savingPw && s.btnDisabled]}
          onPress={handleSavePassword}
          disabled={savingPw}
        >
          {savingPw
            ? <ActivityIndicator color={Colors.white} size="small" />
            : <Text style={s.btnText}>Update Password</Text>}
        </TouchableOpacity>
      </View>

      {/* ── Employee Info (Employee only) ── */}
      {isEmployee && (
        <View style={s.card}>
          <Text style={s.cardTitle}>My Info</Text>

          <ErrorBox message={phoneError} />
          <SuccessBox message={phoneSuccess ? 'Phone updated!' : ''} />

          <Text style={s.label}>Business</Text>
          <View style={s.infoRow}>
            <Ionicons name="business-outline" size={15} color={Colors.textMuted} />
            <Text style={s.infoText}>
              {loadingBiz ? 'Loading…' : (empBusinessName || 'Not assigned to a business')}
            </Text>
          </View>

          {user?.employeeRole ? (
            <>
              <Text style={s.label}>Role</Text>
              <View style={s.infoRow}>
                <Ionicons name="briefcase-outline" size={15} color={Colors.textMuted} />
                <Text style={s.infoText}>{user.employeeRole}</Text>
              </View>
            </>
          ) : null}

          <Text style={s.label}>Phone</Text>
          <TextInput
            style={s.input}
            value={phoneForm.phone}
            onChangeText={(v) => { setPhoneForm({ phone: v }); setPhoneSuccess(false); setPhoneError(''); }}
            placeholder="+1 (555) 000-0000"
            keyboardType="phone-pad"
          />

          <TouchableOpacity
            style={[s.btn, savingPhone && s.btnDisabled]}
            onPress={handleSavePhone}
            disabled={savingPhone}
          >
            {savingPhone
              ? <ActivityIndicator color={Colors.white} size="small" />
              : <Text style={s.btnText}>Save Phone</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* ── Business Settings (Business Owner only) ── */}
      {isBusinessOwner && business && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Business Settings</Text>

          <ErrorBox message={bizError} />
          <SuccessBox message={bizSuccess ? 'Business updated!' : ''} />

          <Text style={s.label}>Business Name *</Text>
          <TextInput
            style={s.input}
            value={bizForm.name}
            onChangeText={(v) => { setBizForm((p) => ({ ...p, name: v })); setBizSuccess(false); setBizError(''); }}
            placeholder="My Business"
            autoCapitalize="words"
          />

          <Text style={s.label}>Address</Text>
          <TextInput
            style={s.input}
            value={bizForm.address}
            onChangeText={(v) => { setBizForm((p) => ({ ...p, address: v })); setBizSuccess(false); setBizError(''); }}
            placeholder="123 Main St"
          />

          <Text style={s.label}>Work Week</Text>
          <View style={s.segRow}>
            {([5, 6] as const).map((d) => (
              <TouchableOpacity
                key={d}
                style={[s.segBtn, bizForm.workWeekDays === d && s.segBtnActive]}
                onPress={() => { setBizForm((p) => ({ ...p, workWeekDays: d })); setBizSuccess(false); }}
              >
                <Text style={[s.segBtnText, bizForm.workWeekDays === d && s.segBtnTextActive]}>
                  {d}-day week
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.label}>Standard Hours / Day</Text>
          <View style={s.hoursRow}>
            <TextInput
              style={[s.input, s.hoursInput]}
              value={bizForm.standardDayHours}
              onChangeText={(v) => { setBizForm((p) => ({ ...p, standardDayHours: v.replace(/[^0-9.]/g, '') })); setBizSuccess(false); setBizError(''); }}
              keyboardType="decimal-pad"
              placeholder="8"
            />
            <Text style={s.hoursUnit}>hours  ·  overtime starts after hour {bizForm.standardDayHours || '8'}</Text>
          </View>

          <TouchableOpacity
            style={[s.btn, savingBiz && s.btnDisabled]}
            onPress={handleSaveBusiness}
            disabled={savingBiz}
          >
            {savingBiz
              ? <ActivityIndicator color={Colors.white} size="small" />
              : <Text style={s.btnText}>Save Business</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* ── Logout ── */}
      <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={Colors.error} />
        <Text style={s.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  avatarSection: { alignItems: 'center', paddingVertical: 28 },
  avatar:        { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText:    { fontSize: 32, fontWeight: '800', color: Colors.white },
  roleLabel:     { fontSize: 14, fontWeight: '600', color: Colors.primary, marginBottom: 4 },
  emailLabel:    { fontSize: 13, color: Colors.textMuted },

  card:      { backgroundColor: Colors.white, borderRadius: 14, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 14 },

  label: { fontSize: 13, fontWeight: '500', color: Colors.text, marginBottom: 6, marginTop: 8 },
  input: { borderWidth: 1, borderColor: Colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: Colors.text, backgroundColor: Colors.white },

  btn:         { backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 16 },
  btnDisabled: { opacity: 0.6 },
  btnText:     { color: Colors.white, fontWeight: '600', fontSize: 15 },


  infoRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderWidth: 1, borderColor: Colors.border, borderRadius: 8, paddingHorizontal: 12, marginBottom: 4, backgroundColor: Colors.background },
  infoText: { fontSize: 14, color: Colors.text, flex: 1 },

  segRow:         { flexDirection: 'row', gap: 10, marginBottom: 4 },
  segBtn:         { flex: 1, borderWidth: 1, borderColor: Colors.border, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  segBtnActive:   { backgroundColor: Colors.primary, borderColor: Colors.primary },
  segBtnText:     { fontSize: 13, fontWeight: '500', color: Colors.text },
  segBtnTextActive: { color: Colors.white, fontWeight: '600' },
  hoursRow:       { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hoursInput:     { width: 72 },
  hoursUnit:      { fontSize: 12, color: Colors.textMuted, flex: 1 },

  logoutBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, marginTop: 8 },
  logoutText: { color: Colors.error, fontSize: 15, fontWeight: '600' },
});
