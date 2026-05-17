import { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { scheduleService, Shift } from '../../services/schedule.service';
import { shiftTemplateService, ShiftTemplate } from '../../services/shiftTemplate.service';
import { availabilityService, AvailabilityRecord, AvailabilityStatus } from '../../services/availability.service';
import { employeeService, Employee } from '../../services/employee.service';
import { Colors } from '../../constants/colors';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const todayStr = () => new Date().toISOString().split('T')[0];

const addDays = (d: string, n: number): string => {
  const dt = new Date(d + 'T00:00:00');
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().split('T')[0];
};

const getWeekSunday = (offset = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + offset * 7);
  return d.toISOString().split('T')[0];
};

const getWeekDays = (sunday: string): string[] =>
  Array.from({ length: 7 }, (_, i) => addDays(sunday, i));

const fmtWeekLabel = (sunday: string): string => {
  const days = getWeekDays(sunday);
  const s = new Date(days[0] + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const e = new Date(days[6] + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${s} – ${e}`;
};

const fmtDay = (date: string) =>
  new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });

const fmtDayNum = (date: string) =>
  new Date(date + 'T00:00:00').getDate();

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ─── Wheel picker constants ───────────────────────────────────────────────────
const ITEM_H    = 46;
const VISIBLE   = 5;              // number of items visible in the drum
const HOURS     = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES   = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

// ─── WheelPicker ─────────────────────────────────────────────────────────────
function WheelPicker({ values, index, onSelect }: {
  values: string[];
  index: number;
  onSelect: (i: number) => void;
}) {
  const ref = useRef<ScrollView>(null);

  // Scroll to the selected index whenever it changes
  useEffect(() => {
    const t = setTimeout(() => {
      ref.current?.scrollTo({ y: index * ITEM_H, animated: false });
    }, 50);
    return () => clearTimeout(t);
  }, [index]);

  const snap = (y: number) => {
    const i = Math.max(0, Math.min(Math.round(y / ITEM_H), values.length - 1));
    ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
    onSelect(i);
  };

  return (
    <View style={tp.wheelWrap}>
      {/* Highlight bar behind the centre item */}
      <View style={tp.wheelHighlight} pointerEvents="none" />

      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
        onMomentumScrollEnd={(e) => snap(e.nativeEvent.contentOffset.y)}
      >
        {values.map((val, i) => {
          const dist = Math.abs(i - index);
          return (
            <TouchableOpacity
              key={i}
              activeOpacity={0.6}
              style={tp.wheelItem}
              onPress={() => snap(i * ITEM_H)}
            >
              <Text style={[
                tp.wheelItemText,
                i === index && tp.wheelItemTextActive,
                { opacity: dist === 0 ? 1 : dist === 1 ? 0.45 : 0.18 },
              ]}>
                {val}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ─── TimePicker ───────────────────────────────────────────────────────────────
function TimePicker({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [hIdx, setHIdx] = useState(8);   // default 08:xx
  const [mIdx, setMIdx] = useState(0);   // default xx:00

  // Sync wheel position when parent value changes
  useEffect(() => {
    if (!value) return;
    const [h, m] = value.split(':').map(Number);
    setHIdx(isNaN(h) ? 8 : h);
    setMIdx(isNaN(m) ? 0 : m);
  }, [value]);

  const pickH = (i: number) => {
    setHIdx(i);
    onChange(`${HOURS[i]}:${MINUTES[mIdx]}`);
  };
  const pickM = (i: number) => {
    setMIdx(i);
    onChange(`${HOURS[hIdx]}:${MINUTES[i]}`);
  };

  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={tp.label}>{label}</Text>
      <View style={tp.row}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={tp.colLabel}>Hour</Text>
          <WheelPicker values={HOURS}   index={hIdx} onSelect={pickH} />
        </View>
        <Text style={tp.colon}>:</Text>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={tp.colLabel}>Minute</Text>
          <WheelPicker values={MINUTES} index={mIdx} onSelect={pickM} />
        </View>
      </View>
    </View>
  );
}

// ─── Status badge colors ───────────────────────────────────────────────────────
const STATUS_COLOR: Record<AvailabilityStatus, string> = {
  preferred:   '#16a34a',
  available:   '#2563eb',
  unavailable: '#dc2626',
};
const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  preferred:   'Preferred',
  available:   'Available',
  unavailable: 'Unavailable',
};

// ─── Owner modal types ─────────────────────────────────────────────────────────
type OwnerModal =
  | { mode: 'closed' }
  | { mode: 'addTemplate'; dayOfWeek: number }
  | { mode: 'editTemplate'; template: ShiftTemplate }
  | { mode: 'assign'; template: ShiftTemplate; weekSunday: string; weekDate: string };

// ─── Business Owner view ───────────────────────────────────────────────────────
function OwnerSchedule() {
  const [tab, setTab]               = useState<'templates' | 'board'>('board');
  const [weekSunday, setWeekSunday] = useState(() => getWeekSunday());
  const [templates, setTemplates]   = useState<ShiftTemplate[]>([]);
  const [shifts, setShifts]         = useState<Shift[]>([]);
  const [availability, setAvailability] = useState<AvailabilityRecord[]>([]);
  const [employees, setEmployees]   = useState<Employee[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal]           = useState<OwnerModal>({ mode: 'closed' });
  const [form, setForm]             = useState({ name: '', startTime: '', endTime: '' });
  const [formDow, setFormDow]       = useState(0);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState('');

  const weekDays = getWeekDays(weekSunday);
  const today    = todayStr();

  // ── Load ──────────────────────────────────────────────────────────────────────
  const load = useCallback(async (sunday: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [tmpl, shiftsData, avail, emps] = await Promise.all([
        shiftTemplateService.getAll(),
        scheduleService.getByWeek(sunday),
        availabilityService.getForWeek(sunday),
        employeeService.getEmployees(),
      ]);
      setTemplates(tmpl);
      setShifts(shiftsData);
      setAvailability(avail);
      setEmployees(emps.filter((e) => e.isActive));
    } catch {
      Alert.alert('Error', 'Failed to load schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(weekSunday); }, [weekSunday]));

  const goWeek = (dir: 1 | -1) => setWeekSunday(addDays(weekSunday, dir * 7));

  // ── Template modal helpers ────────────────────────────────────────────────────
  const openAddTemplate = (dow: number) => {
    setForm({ name: '', startTime: '08:00', endTime: '16:00' });
    setFormDow(dow);
    setFormError('');
    setModal({ mode: 'addTemplate', dayOfWeek: dow });
  };

  const openEditTemplate = (t: ShiftTemplate) => {
    setForm({ name: t.name, startTime: t.startTime, endTime: t.endTime });
    setFormError('');
    setModal({ mode: 'editTemplate', template: t });
  };

  const closeModal = () => setModal({ mode: 'closed' });

  const handleSaveTemplate = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required'); return; }
    if (!form.startTime) { setFormError('Select a start time'); return; }
    if (!form.endTime) { setFormError('Select an end time'); return; }

    setSaving(true);
    try {
      if (modal.mode === 'addTemplate') {
        await shiftTemplateService.create({
          dayOfWeek: formDow,
          name: form.name.trim(),
          startTime: form.startTime,
          endTime: form.endTime,
        });
      } else if (modal.mode === 'editTemplate') {
        await shiftTemplateService.update(modal.template._id, {
          name: form.name.trim(),
          startTime: form.startTime,
          endTime: form.endTime,
        });
      }
      closeModal();
      load(weekSunday, true);
    } catch {
      setFormError('Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTemplate = (t: ShiftTemplate) => {
    closeModal();
    setTimeout(() => {
      Alert.alert('Delete Template', `Remove "${t.name}"? This won't delete existing assigned shifts.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await shiftTemplateService.delete(t._id);
              load(weekSunday, true);
            } catch {
              Alert.alert('Error', 'Failed to delete template');
            }
          },
        },
      ]);
    }, 300);
  };

  // ── Assign modal helpers ──────────────────────────────────────────────────────
  const openAssign = (template: ShiftTemplate) => {
    const weekDate = addDays(weekSunday, template.dayOfWeek);
    setModal({ mode: 'assign', template, weekSunday, weekDate });
  };

  const assignEmployee = async (empId: string) => {
    if (modal.mode !== 'assign') return;
    const { template, weekSunday: ws } = modal;
    // If already assigned, unassign
    const existing = shifts.find((s) => {
      const tid = typeof s.templateId === 'object' ? s.templateId?._id : s.templateId;
      const eid = typeof s.employeeId === 'object' ? s.employeeId._id : s.employeeId;
      return tid === template._id && eid === empId;
    });
    if (existing) {
      Alert.alert('Unassign', 'Remove this employee from the shift?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove', style: 'destructive',
          onPress: async () => {
            try {
              await scheduleService.deleteShift(existing._id);
              load(ws, true);
            } catch {
              Alert.alert('Error', 'Failed to unassign employee');
            }
          },
        },
      ]);
      return;
    }
    try {
      await scheduleService.assignEmployee(template._id, ws, empId);
      load(ws, true);
    } catch {
      Alert.alert('Error', 'Failed to assign employee');
    }
  };

  // ── Availability lookup ───────────────────────────────────────────────────────
  const getAvailability = (empId: string, templateId: string): AvailabilityStatus | null => {
    const rec = availability.find((a) => {
      const eid = typeof a.employeeId === 'object' ? a.employeeId._id : a.employeeId;
      return eid === empId && a.templateId === templateId;
    });
    return rec?.status ?? null;
  };

  const isAssigned = (empId: string, templateId: string) =>
    shifts.some((s) => {
      const tid = typeof s.templateId === 'object' ? s.templateId?._id : s.templateId;
      const eid = typeof s.employeeId === 'object' ? s.employeeId._id : s.employeeId;
      return tid === templateId && eid === empId;
    });

  // ── Templates for a given day ─────────────────────────────────────────────────
  const templatesForDay = (dow: number) =>
    templates.filter((t) => t.dayOfWeek === dow);

  // ── Assign count for a template in this week ──────────────────────────────────
  const assignedCount = (templateId: string) =>
    shifts.filter((s) => {
      const tid = typeof s.templateId === 'object' ? s.templateId?._id : s.templateId;
      return tid === templateId;
    }).length;

  if (loading) {
    return <View style={s.center}><ActivityIndicator size="large" color={Colors.primary} /></View>;
  }

  return (
    <>
      {/* ── Tab bar ── */}
      <View style={s.tabBar}>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'board' && s.tabBtnActive]}
          onPress={() => setTab('board')}
        >
          <Ionicons name="calendar-outline" size={14} color={tab === 'board' ? Colors.primary : Colors.textMuted} />
          <Text style={[s.tabBtnText, tab === 'board' && s.tabBtnTextActive]}>Weekly Board</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'templates' && s.tabBtnActive]}
          onPress={() => setTab('templates')}
        >
          <Ionicons name="list-outline" size={14} color={tab === 'templates' ? Colors.primary : Colors.textMuted} />
          <Text style={[s.tabBtnText, tab === 'templates' && s.tabBtnTextActive]}>Shift Structure</Text>
        </TouchableOpacity>
      </View>

      {/* ── Templates Tab ── */}
      {tab === 'templates' && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(weekSunday, true); }} />}
        >
          <Text style={s.sectionNote}>
            Define your recurring shift structure once. These repeat every week automatically.
          </Text>

          {DAY_NAMES.map((dayName, dow) => {
            const dayTemplates = templatesForDay(dow);
            return (
              <View key={dow} style={s.daySection}>
                <View style={s.daySectionHeader}>
                  <Text style={s.daySectionTitle}>{dayName}</Text>
                  <TouchableOpacity style={s.addDayBtn} onPress={() => openAddTemplate(dow)}>
                    <Ionicons name="add" size={16} color={Colors.primary} />
                    <Text style={s.addDayBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
                {dayTemplates.length === 0 ? (
                  <Text style={s.noTemplatesText}>No shifts defined</Text>
                ) : (
                  dayTemplates.map((t) => (
                    <TouchableOpacity key={t._id} style={s.templateRow} onPress={() => openEditTemplate(t)}>
                      <View style={s.templateRowLeft}>
                        <Text style={s.templateName}>{t.name}</Text>
                        <Text style={s.templateTime}>{t.startTime} – {t.endTime}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={Colors.border} />
                    </TouchableOpacity>
                  ))
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* ── Board Tab ── */}
      {tab === 'board' && (
        <View style={{ flex: 1 }}>
          {/* Week navigator */}
          <View style={s.nav}>
            <TouchableOpacity onPress={() => goWeek(-1)} style={s.navBtn}>
              <Ionicons name="chevron-back" size={20} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={s.navLabel}>{fmtWeekLabel(weekSunday)}</Text>
            <TouchableOpacity onPress={() => goWeek(1)} style={s.navBtn}>
              <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flex: 1 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(weekSunday, true); }} />}
          >
            {weekDays.map((date, i) => {
              const isT = date === today;
              const dayTemplates = templatesForDay(i);
              return (
                <View key={date} style={s.boardCol}>
                  {/* Day header */}
                  <View style={[s.boardDayHeader, isT && s.boardDayHeaderToday]}>
                    <Text style={[s.boardDayWd, isT && s.boardDayTodayText]}>{fmtDay(date)}</Text>
                    <Text style={[s.boardDayNum, isT && s.boardDayTodayText]}>{fmtDayNum(date)}</Text>
                  </View>

                  {/* Template cards */}
                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                    {dayTemplates.length === 0 ? (
                      <TouchableOpacity style={s.boardEmptyDay} onPress={() => { setTab('templates'); }}>
                        <Ionicons name="add-circle-outline" size={22} color={Colors.border} />
                        <Text style={s.boardEmptyDayText}>Add shifts</Text>
                      </TouchableOpacity>
                    ) : (
                      dayTemplates.map((t) => {
                        const count = assignedCount(t._id);
                        return (
                          <TouchableOpacity key={t._id} style={s.boardCard} onPress={() => openAssign(t)}>
                            <Text style={s.boardCardName} numberOfLines={1}>{t.name}</Text>
                            <Text style={s.boardCardTime}>{t.startTime} – {t.endTime}</Text>
                            <View style={s.boardCardFooter}>
                              <Ionicons name="person-outline" size={11} color={Colors.textMuted} />
                              <Text style={s.boardCardCount}>
                                {count === 0 ? 'Unassigned' : `${count} assigned`}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* ── Add / Edit Template Modal ── */}
      <Modal
        visible={modal.mode === 'addTemplate' || modal.mode === 'editTemplate'}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        <View style={s.modal}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>
              {modal.mode === 'addTemplate'
                ? `New Shift — ${DAY_NAMES[formDow]}`
                : `Edit — ${(modal as { mode: 'editTemplate'; template: ShiftTemplate }).template?.name}`}
            </Text>
            <TouchableOpacity onPress={closeModal}>
              <Ionicons name="close" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={s.modalBody} keyboardShouldPersistTaps="handled">
            {formError ? <View style={s.errorBox}><Text style={s.errorText}>{formError}</Text></View> : null}

            {modal.mode === 'addTemplate' && (
              <>
                <Text style={s.label}>Day</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  {DAY_NAMES.map((d, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[s.dowChip, formDow === i && s.dowChipActive]}
                      onPress={() => setFormDow(i)}
                    >
                      <Text style={[s.dowChipText, formDow === i && s.dowChipTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <Text style={s.label}>Shift Name *</Text>
            <TextInput
              style={s.input}
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Morning Shift"
            />

            <TimePicker
              label="Start Time *"
              value={form.startTime}
              onChange={(v) => setForm({ ...form, startTime: v })}
            />

            <TimePicker
              label="End Time *"
              value={form.endTime}
              onChange={(v) => setForm({ ...form, endTime: v })}
            />

            {modal.mode === 'editTemplate' && (
              <TouchableOpacity
                style={s.deleteLinkBtn}
                onPress={() => handleDeleteTemplate((modal as { mode: 'editTemplate'; template: ShiftTemplate }).template)}
              >
                <Ionicons name="trash-outline" size={15} color={Colors.error} />
                <Text style={s.deleteLinkText}>Delete this shift</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[s.saveBtn, saving && s.saveBtnDisabled]}
              onPress={handleSaveTemplate}
              disabled={saving}
            >
              {saving
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={s.saveBtnText}>{modal.mode === 'addTemplate' ? 'Create Shift' : 'Update Shift'}</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Assign Modal ── */}
      <Modal
        visible={modal.mode === 'assign'}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        {modal.mode === 'assign' && (() => {
          const { template, weekDate } = modal as { mode: 'assign'; template: ShiftTemplate; weekSunday: string; weekDate: string };
          // Sort employees: preferred > available > unavailable > no-response
          const ORDER: Record<string, number> = { preferred: 0, available: 1, unavailable: 2, none: 3 };
          const sorted = [...employees].sort((a, b) => {
            const sa = getAvailability(a._id, template._id) ?? 'none';
            const sb = getAvailability(b._id, template._id) ?? 'none';
            return (ORDER[sa] ?? 3) - (ORDER[sb] ?? 3);
          });
          return (
            <View style={s.modal}>
              <View style={s.modalHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={s.modalTitle}>{template.name}</Text>
                  <Text style={s.modalSubtitle}>
                    {new Date(weekDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                    {'  ·  '}{template.startTime} – {template.endTime}
                  </Text>
                </View>
                <TouchableOpacity onPress={closeModal}>
                  <Ionicons name="close" size={24} color={Colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView style={s.modalBody}>
                <Text style={s.assignSectionLabel}>Employees</Text>
                {employees.length === 0 ? (
                  <Text style={s.noTemplatesText}>No employees yet. Add employees first.</Text>
                ) : (
                  sorted.map((emp) => {
                    const avail = getAvailability(emp._id, template._id);
                    const assigned = isAssigned(emp._id, template._id);
                    return (
                      <TouchableOpacity
                        key={emp._id}
                        style={[s.assignRow, assigned && s.assignRowAssigned]}
                        onPress={() => assignEmployee(emp._id)}
                      >
                        <View style={s.assignAvatar}>
                          <Text style={s.assignAvatarText}>{emp.fullName.charAt(0).toUpperCase()}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={s.assignName}>{emp.fullName}</Text>
                          {emp.employeeRole ? <Text style={s.assignRole}>{emp.employeeRole}</Text> : null}
                        </View>
                        {avail ? (
                          <View style={[s.availBadge, { backgroundColor: STATUS_COLOR[avail] + '20' }]}>
                            <Text style={[s.availBadgeText, { color: STATUS_COLOR[avail] }]}>
                              {STATUS_LABEL[avail]}
                            </Text>
                          </View>
                        ) : (
                          <Text style={s.noAvailText}>No response</Text>
                        )}
                        {assigned && (
                          <View style={s.assignedBadge}>
                            <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          );
        })()}
      </Modal>
    </>
  );
}

// ─── Employee view ─────────────────────────────────────────────────────────────
function EmployeeSchedule() {
  const [tab, setTab]               = useState<'shifts' | 'availability'>('shifts');
  const [shifts, setShifts]         = useState<Shift[]>([]);
  const [templates, setTemplates]   = useState<ShiftTemplate[]>([]);
  const [pendingAvail, setPendingAvail] = useState<Record<string, AvailabilityStatus>>({});
  const [weekSunday, setWeekSunday] = useState(() => getWeekSunday(0));
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (ws: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [shiftsData, tmpl, avail] = await Promise.all([
        scheduleService.getMyShifts(),
        shiftTemplateService.getAll(),
        availabilityService.getMine(ws),
      ]);
      setShifts(shiftsData);
      setTemplates(tmpl);
      const map: Record<string, AvailabilityStatus> = {};
      avail.forEach((r) => { map[r.templateId] = r.status; });
      setPendingAvail(map);
    } catch {
      Alert.alert('Error', 'Failed to load schedule');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(weekSunday); }, [weekSunday]));

  const goWeek = (dir: 1 | -1) => setWeekSunday(addDays(weekSunday, dir * 7));

  const toggleStatus = (templateId: string, status: AvailabilityStatus) => {
    setPendingAvail((prev) => ({
      ...prev,
      [templateId]: prev[templateId] === status ? 'unavailable' : status,
    }));
  };

  const submitAvailability = async () => {
    setSubmitting(true);
    try {
      const subs = templates.map((t) => ({
        templateId: t._id,
        status: pendingAvail[t._id] ?? 'unavailable',
      }));
      await availabilityService.submit(weekSunday, subs);
      const map: Record<string, AvailabilityStatus> = {};
      subs.forEach(({ templateId, status }) => { map[templateId] = status; });
      setPendingAvail(map);
      Alert.alert('Submitted', 'Your availability has been saved.');
    } catch {
      Alert.alert('Error', 'Failed to submit. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <View style={s.center}><ActivityIndicator size="large" color={Colors.primary} /></View>;
  }

  return (
    <>
      {/* ── Tab bar ── */}
      <View style={s.tabBar}>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'shifts' && s.tabBtnActive]}
          onPress={() => setTab('shifts')}
        >
          <Ionicons name="calendar-outline" size={14} color={tab === 'shifts' ? Colors.primary : Colors.textMuted} />
          <Text style={[s.tabBtnText, tab === 'shifts' && s.tabBtnTextActive]}>My Shifts</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'availability' && s.tabBtnActive]}
          onPress={() => setTab('availability')}
        >
          <Ionicons name="checkmark-circle-outline" size={14} color={tab === 'availability' ? Colors.primary : Colors.textMuted} />
          <Text style={[s.tabBtnText, tab === 'availability' && s.tabBtnTextActive]}>Availability</Text>
        </TouchableOpacity>
      </View>

      {/* ── My Shifts ── */}
      {tab === 'shifts' && (() => {
        const weekDays   = getWeekDays(weekSunday);
        const weekShifts = shifts.filter((sh) => weekDays.includes(sh.date));
        return (
          <View style={{ flex: 1 }}>
            <View style={s.nav}>
              <TouchableOpacity onPress={() => goWeek(-1)} style={s.navBtn}>
                <Ionicons name="chevron-back" size={20} color={Colors.primary} />
              </TouchableOpacity>
              <Text style={s.navLabel}>{fmtWeekLabel(weekSunday)}</Text>
              <TouchableOpacity onPress={() => goWeek(1)} style={s.navBtn}>
                <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            {weekShifts.length === 0 ? (
              <View style={s.emptyFull}>
                <Ionicons name="calendar-outline" size={48} color={Colors.border} />
                <Text style={s.emptyText}>No shifts this week.</Text>
              </View>
            ) : (
              <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(weekSunday, true); }} />}
              >
                {weekShifts.map((shift) => {
                  const d   = new Date(shift.date + 'T00:00:00');
                  const isT = shift.date === todayStr();
                  return (
                    <View key={shift._id} style={[s.empShiftCard, isT && s.empShiftCardToday]}>
                      <View style={s.dateBlock}>
                        <Text style={s.dateWd}>{d.toLocaleDateString('en-US', { weekday: 'short' })}</Text>
                        <Text style={s.dateNum}>{d.getDate()}</Text>
                        <Text style={s.dateMon}>{d.toLocaleDateString('en-US', { month: 'short' })}</Text>
                      </View>
                      <View style={s.empShiftInfo}>
                        <Text style={s.empShiftRole}>{shift.role || 'Shift'}</Text>
                        <Text style={s.empShiftTime}>{shift.startTime} – {shift.endTime}</Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        );
      })()}

      {/* ── Availability ── */}
      {tab === 'availability' && (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(weekSunday, true); }} />}
        >
          {/* Week navigator */}
          <View style={[s.nav, { marginBottom: 12, borderRadius: 10 }]}>
            <TouchableOpacity onPress={() => goWeek(-1)} style={s.navBtn}>
              <Ionicons name="chevron-back" size={20} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={s.navLabel}>{fmtWeekLabel(weekSunday)}</Text>
            <TouchableOpacity onPress={() => goWeek(1)} style={s.navBtn}>
              <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          <Text style={s.sectionNote}>
            Mark your availability for each shift. Tap a status to select it.
          </Text>

          {templates.length === 0 ? (
            <View style={s.emptyFull}>
              <Ionicons name="calendar-outline" size={40} color={Colors.border} />
              <Text style={s.emptyText}>No shifts defined by your manager yet.</Text>
            </View>
          ) : (
            DAY_NAMES.map((dayName, dow) => {
              const dayTemplates = templates.filter((t) => t.dayOfWeek === dow);
              if (dayTemplates.length === 0) return null;
              const weekDate = addDays(weekSunday, dow);
              return (
                <View key={dow} style={s.availDaySection}>
                  <Text style={s.availDayHeader}>
                    {dayName} · {new Date(weekDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                  {dayTemplates.map((t) => {
                    const current = pendingAvail[t._id] ?? null;
                    return (
                      <View key={t._id} style={s.availCard}>
                        <View style={s.availCardHeader}>
                          <Text style={s.availCardName}>{t.name}</Text>
                          <Text style={s.availCardTime}>{t.startTime} – {t.endTime}</Text>
                        </View>
                        <View style={s.availBtnRow}>
                          {(['preferred', 'available', 'unavailable'] as AvailabilityStatus[]).map((st) => (
                            <TouchableOpacity
                              key={st}
                              style={[
                                s.availBtn,
                                current === st && { backgroundColor: STATUS_COLOR[st], borderColor: STATUS_COLOR[st] },
                              ]}
                              onPress={() => toggleStatus(t._id, st)}
                            >
                              <Text style={[s.availBtnText, current === st && s.availBtnTextActive]}>
                                {STATUS_LABEL[st]}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })
          )}

          {templates.length > 0 && (
            <TouchableOpacity
              style={[s.saveBtn, submitting && s.saveBtnDisabled]}
              onPress={submitAvailability}
              disabled={submitting}
            >
              {submitting
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={s.saveBtnText}>Submit Availability</Text>}
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </>
  );
}

// ─── Router ───────────────────────────────────────────────────────────────────
export default function ScheduleScreen() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      {role === 'EMPLOYEE' ? <EmployeeSchedule /> : <OwnerSchedule />}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyFull: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 40 },
  emptyText: { fontSize: 14, color: Colors.textMuted, textAlign: 'center' },

  // Tab bar
  tabBar:          { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 12 },
  tabBtn:          { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive:    { borderBottomColor: Colors.primary },
  tabBtnText:      { fontSize: 13, fontWeight: '500', color: Colors.textMuted },
  tabBtnTextActive:{ color: Colors.primary },

  // Navigator
  nav:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  navBtn:   { padding: 6 },
  navLabel: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '600', color: Colors.text },

  // Templates list
  sectionNote:    { fontSize: 13, color: Colors.textMuted, marginBottom: 16, lineHeight: 18 },
  daySection:     { marginBottom: 20 },
  daySectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  daySectionTitle:  { fontSize: 14, fontWeight: '700', color: Colors.text },
  addDayBtn:        { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: Colors.primaryLight, borderRadius: 12 },
  addDayBtnText:    { fontSize: 12, fontWeight: '600', color: Colors.primary },
  templateRow:      { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 6, borderWidth: 1, borderColor: Colors.border },
  templateRowLeft:  { flex: 1 },
  templateName:     { fontSize: 14, fontWeight: '600', color: Colors.text },
  templateTime:     { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  noTemplatesText:  { fontSize: 12, color: Colors.textMuted, fontStyle: 'italic', paddingLeft: 4 },

  // Board
  boardCol:           { width: 150, borderRightWidth: 1, borderRightColor: Colors.border, backgroundColor: Colors.background },
  boardDayHeader:     { height: 52, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  boardDayHeaderToday:{ backgroundColor: Colors.primary },
  boardDayWd:         { fontSize: 10, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase' },
  boardDayNum:        { fontSize: 20, fontWeight: '800', color: Colors.text },
  boardDayTodayText:  { color: Colors.white },
  boardCard:          { margin: 6, padding: 10, backgroundColor: Colors.white, borderRadius: 10, borderWidth: 1, borderColor: Colors.border },
  boardCardName:      { fontSize: 12, fontWeight: '700', color: Colors.text, marginBottom: 2 },
  boardCardTime:      { fontSize: 11, color: Colors.primary, fontWeight: '600', marginBottom: 6 },
  boardCardFooter:    { flexDirection: 'row', alignItems: 'center', gap: 4 },
  boardCardCount:     { fontSize: 10, color: Colors.textMuted },
  boardEmptyDay:      { margin: 8, padding: 12, alignItems: 'center', gap: 4, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed' },
  boardEmptyDayText:  { fontSize: 11, color: Colors.textMuted },

  // Modal
  modal:       { flex: 1, backgroundColor: Colors.white },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle:  { fontSize: 17, fontWeight: '700', color: Colors.text },
  modalSubtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2 },
  modalBody:   { padding: 20 },
  errorBox:    { backgroundColor: Colors.errorBg, borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText:   { color: Colors.error, fontSize: 13 },
  label:       { fontSize: 13, fontWeight: '500', color: Colors.text, marginBottom: 6, marginTop: 8 },
  input:       { borderWidth: 1, borderColor: Colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: Colors.text, marginBottom: 4 },
  deleteLinkBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 20, justifyContent: 'center' },
  deleteLinkText: { color: Colors.error, fontSize: 14, fontWeight: '500' },
  saveBtn:         { backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 20, marginBottom: 20 },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText:     { color: Colors.white, fontWeight: '600', fontSize: 15 },

  // Day-of-week chips
  dowChip:         { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, marginRight: 6, backgroundColor: Colors.white },
  dowChipActive:   { backgroundColor: Colors.primary, borderColor: Colors.primary },
  dowChipText:     { fontSize: 13, color: Colors.textMuted, fontWeight: '500' },
  dowChipTextActive: { color: Colors.white },

  // Assign modal
  assignSectionLabel: { fontSize: 12, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  assignRow:          { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  assignRowAssigned:  { backgroundColor: '#f0fdf4' },
  assignAvatar:       { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight, justifyContent: 'center', alignItems: 'center' },
  assignAvatarText:   { fontSize: 14, fontWeight: '700', color: Colors.primary },
  assignName:         { fontSize: 14, fontWeight: '600', color: Colors.text },
  assignRole:         { fontSize: 12, color: Colors.textMuted },
  availBadge:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  availBadgeText:     { fontSize: 11, fontWeight: '600' },
  noAvailText:        { fontSize: 11, color: Colors.textMuted },
  assignedBadge:      { marginLeft: 2 },

  // Employee availability
  availDaySection:  { marginBottom: 16 },
  availDayHeader:   { fontSize: 13, fontWeight: '700', color: Colors.textMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.3 },
  availCard:        { backgroundColor: Colors.white, borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  availCardHeader:  { marginBottom: 10 },
  availCardName:    { fontSize: 14, fontWeight: '600', color: Colors.text },
  availCardTime:    { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  availBtnRow:      { flexDirection: 'row', gap: 6 },
  availBtn:         { flex: 1, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', backgroundColor: Colors.white },
  availBtnText:     { fontSize: 11, fontWeight: '600', color: Colors.textMuted },
  availBtnTextActive: { color: Colors.white },

  // Employee shift cards
  empShiftCard:      { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.white, borderRadius: 12, padding: 14, marginBottom: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  empShiftCardToday: { borderLeftWidth: 3, borderLeftColor: Colors.primary },
  dateBlock:         { width: 44, alignItems: 'center', backgroundColor: Colors.primaryLight, borderRadius: 8, paddingVertical: 6, marginRight: 14 },
  dateWd:            { fontSize: 9, fontWeight: '700', color: Colors.primary, textTransform: 'uppercase' },
  dateNum:           { fontSize: 20, fontWeight: '800', color: Colors.primary, lineHeight: 24 },
  dateMon:           { fontSize: 9, fontWeight: '600', color: Colors.primary },
  empShiftInfo:      { flex: 1 },
  empShiftRole:      { fontSize: 14, fontWeight: '600', color: Colors.text },
  empShiftTime:      { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
});

// ─── TimePicker styles ────────────────────────────────────────────────────────
const WHEEL_H = ITEM_H * VISIBLE;

const tp = StyleSheet.create({
  label:    { fontSize: 13, fontWeight: '600', color: Colors.text, marginBottom: 6, marginTop: 14 },
  colLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 4 },
  row:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colon:    { fontSize: 26, fontWeight: '800', color: Colors.text, marginTop: 20, paddingHorizontal: 4 },

  // Drum/wheel container
  wheelWrap:      { height: WHEEL_H, overflow: 'hidden', width: '100%', borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.background },
  wheelHighlight: { position: 'absolute', top: ITEM_H * 2, left: 0, right: 0, height: ITEM_H, backgroundColor: Colors.primaryLight, zIndex: 0 },
  wheelItem:      { height: ITEM_H, justifyContent: 'center', alignItems: 'center' },
  wheelItemText:      { fontSize: 20, fontWeight: '500', color: Colors.text },
  wheelItemTextActive:{ fontSize: 26, fontWeight: '800', color: Colors.primary },
});
