import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import { DEFAULT_WEEKLY_SCHEDULE } from '../services/localStorageService';
import TimePickerModal from './TimePickerModal';
import { triggerSelectionHaptic, triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';

const ORDERED_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function WeeklyScheduleCard({ schedule, onSaveGenericSchedule, onUpdateDay }) {
  const { colors } = useTheme();
  const [startHourInput, setStartHourInput] = useState(schedule.startHour || '08:00');
  const [endHourInput, setEndHourInput] = useState(schedule.endHour || '20:00');
  const [savedBanner, setSavedBanner] = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState('monday');
  const [pickerConfig, setPickerConfig] = useState({ visible: false, title: '', value: '08:00', target: null });

  useEffect(() => {
    if (schedule.startHour) setStartHourInput(schedule.startHour);
    if (schedule.endHour) setEndHourInput(schedule.endHour);
  }, [schedule.startHour, schedule.endHour]);

  const daysMap = schedule.days || DEFAULT_WEEKLY_SCHEDULE.days;
  const activeDay = daysMap[selectedDayKey] || DEFAULT_WEEKLY_SCHEDULE.days.monday;

  const handleSaveDefault = () => {
    triggerSuccessHaptic();
    const cleanStart = startHourInput.trim() || '08:00';
    const cleanEnd = endHourInput.trim() || '20:00';
    onSaveGenericSchedule(cleanStart, cleanEnd);
    setSavedBanner(`Plage horaire active : ${cleanStart} - ${cleanEnd}`);
  };

  const openPicker = (target, title, value) => {
    triggerSelectionHaptic();
    setPickerConfig({ visible: true, target, title, value });
  };

  const handleConfirmTime = (pickedTime) => {
    if (pickerConfig.target === 'generic-start') setStartHourInput(pickedTime);
    else if (pickerConfig.target === 'generic-end') setEndHourInput(pickedTime);
    else if (pickerConfig.target === 'day-start') onUpdateDay(selectedDayKey, { startHour: pickedTime });
    else if (pickerConfig.target === 'day-end') onUpdateDay(selectedDayKey, { endHour: pickedTime });
  };

  return (
    <View style={styles.sectionWrap}>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">PLAGE HORAIRE GÉNÉRIQUE (SEMAINE)</Text>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
        <View style={styles.titleRow}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">Plage horaire de suivi</Text>
        </View>

        <View style={styles.inputsRow}>
          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Heure de début</Text>
            <Pressable
              onPress={() => openPicker('generic-start', 'Heure de début du suivi', startHourInput)}
              onChangeText={setStartHourInput}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Heure de début du suivi : ${startHourInput}`}
              testID="schedule-start-input"
              style={({ pressed }) => [styles.timeBtn, { backgroundColor: colors.background, borderColor: colors.separator, opacity: pressed ? 0.75 : 1 }]}
            >
              <Ionicons name="sunny-outline" size={17} color={colors.primary} />
              <Text style={[styles.timeBtnValue, { color: colors.text }]}>{startHourInput}</Text>
              <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Heure de fin</Text>
            <Pressable
              onPress={() => openPicker('generic-end', 'Heure de fin du suivi', endHourInput)}
              onChangeText={setEndHourInput}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Heure de fin du suivi : ${endHourInput}`}
              testID="schedule-end-input"
              style={({ pressed }) => [styles.timeBtn, { backgroundColor: colors.background, borderColor: colors.separator, opacity: pressed ? 0.75 : 1 }]}
            >
              <Ionicons name="moon-outline" size={17} color={colors.primary} />
              <Text style={[styles.timeBtnValue, { color: colors.text }]}>{endHourInput}</Text>
              <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        <Pressable onPress={handleSaveDefault} accessible={true} accessibilityRole="button" accessibilityLabel="Enregistrer la plage horaire" testID="save-schedule-button" style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
          <Text style={[styles.primaryBtnText, { color: colors.onPrimary || '#FFFFFF' }]}>Enregistrer la plage horaire</Text>
        </Pressable>
        {Boolean(savedBanner) && <Text style={[styles.savedText, { color: colors.success }]} testID="schedule-saved-confirmation">{savedBanner}</Text>}
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">PERSONNALISATION PAR JOUR DE LA SEMAINE</Text>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
        <View style={styles.daysBar}>
          {ORDERED_DAYS.map((dayKey) => {
            const d = daysMap[dayKey] || DEFAULT_WEEKLY_SCHEDULE.days[dayKey];
            const isSelected = selectedDayKey === dayKey;
            return (
              <Pressable key={dayKey} onPress={() => { triggerSelectionHaptic(); setSelectedDayKey(dayKey); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: isSelected }} accessibilityLabel={`Configurer ${d.label}`} style={[styles.dayPill, { backgroundColor: isSelected ? colors.primary : colors.background, borderColor: d.enabled ? colors.primary : colors.separator }]}>
                <Text style={[styles.dayPillText, { color: isSelected ? (colors.onPrimary || '#FFFFFF') : d.enabled ? colors.text : colors.textMuted }]}>{d.short}</Text>
                <View style={[styles.dayDot, { backgroundColor: d.enabled ? (colors.walk || colors.success) : colors.textMuted }]} />
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.dayDetailBox, { borderTopColor: colors.separator }]}>
          <View style={styles.switchRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Suivi actif le {activeDay.label}</Text>
            <Switch value={activeDay.enabled !== false} onValueChange={(val) => { triggerLightHaptic(); onUpdateDay(selectedDayKey, { enabled: val }); }} trackColor={{ false: colors.border, true: colors.primary }} accessible={true} accessibilityRole="switch" accessibilityLabel={`Activer le suivi le ${activeDay.label}`} />
          </View>

          {activeDay.enabled !== false && (
            <>
              <View style={styles.switchRow}>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>Horaire spécifique ({activeDay.label})</Text>
                <Switch value={Boolean(activeDay.useCustomHours)} onValueChange={(val) => { triggerLightHaptic(); onUpdateDay(selectedDayKey, { useCustomHours: val, startHour: activeDay.startHour || schedule.startHour, endHour: activeDay.endHour || schedule.endHour }); }} trackColor={{ false: colors.border, true: colors.primary }} accessible={true} accessibilityRole="switch" accessibilityLabel={`Utiliser un horaire spécifique le ${activeDay.label}`} />
              </View>

              {activeDay.useCustomHours && (
                <View style={styles.inputsRow}>
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Début ({activeDay.short})</Text>
                    <Pressable onPress={() => openPicker('day-start', `Début (${activeDay.label})`, activeDay.startHour || '08:00')} accessible={true} accessibilityRole="button" accessibilityLabel={`Heure de début pour ${activeDay.label} : ${activeDay.startHour || '08:00'}`} style={[styles.timeBtn, { backgroundColor: colors.background, borderColor: colors.separator }]}>
                      <Ionicons name="time-outline" size={16} color={colors.primary} />
                      <Text style={[styles.timeBtnValue, { color: colors.text }]}>{activeDay.startHour || '08:00'}</Text>
                      <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Fin ({activeDay.short})</Text>
                    <Pressable onPress={() => openPicker('day-end', `Fin (${activeDay.label})`, activeDay.endHour || '20:00')} accessible={true} accessibilityRole="button" accessibilityLabel={`Heure de fin pour ${activeDay.label} : ${activeDay.endHour || '20:00'}`} style={[styles.timeBtn, { backgroundColor: colors.background, borderColor: colors.separator }]}>
                      <Ionicons name="time-outline" size={16} color={colors.primary} />
                      <Text style={[styles.timeBtnValue, { color: colors.text }]}>{activeDay.endHour || '20:00'}</Text>
                      <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </View>

      <TimePickerModal visible={pickerConfig.visible} title={pickerConfig.title} initialValue={pickerConfig.value} onClose={() => setPickerConfig((p) => ({ ...p, visible: false }))} onConfirm={handleConfirmTime} />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 8 },
  sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, padding: 16, marginBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardTitle: { ...typography.headline, fontSize: 17 },
  inputsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  fieldCol: { flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  timeBtn: { minHeight: 46, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, borderCurve: 'continuous', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timeBtnValue: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  primaryBtn: { minHeight: 46, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  savedText: { marginTop: 10, fontSize: 13, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  daysBar: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: 12 },
  dayPill: { flex: 1, minHeight: 48, borderRadius: 12, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center', gap: 4 },
  dayPillText: { fontSize: 12, fontWeight: '700' },
  dayDot: { width: 6, height: 6, borderRadius: 3 },
  dayDetailBox: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 },
  switchRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSubtitle: { fontSize: 14, flex: 1, paddingRight: 8 },
});
