import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { DEFAULT_WEEKLY_SCHEDULE } from '../services/localStorageService';
import { triggerSelectionHaptic, triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';

const ORDERED_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function WeeklyScheduleCard({ schedule, onSaveGenericSchedule, onUpdateDay }) {
  const { colors } = useTheme();
  const [startHourInput, setStartHourInput] = useState(schedule.startHour || '08:00');
  const [endHourInput, setEndHourInput] = useState(schedule.endHour || '20:00');
  const [savedBanner, setSavedBanner] = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState('monday');

  const daysMap = schedule.days || DEFAULT_WEEKLY_SCHEDULE.days;
  const activeDay = daysMap[selectedDayKey] || DEFAULT_WEEKLY_SCHEDULE.days.monday;

  const handleSaveDefault = () => {
    triggerSuccessHaptic();
    const cleanStart = startHourInput.trim() || '08:00';
    const cleanEnd = endHourInput.trim() || '20:00';
    onSaveGenericSchedule(cleanStart, cleanEnd);
    setSavedBanner(`Plage horaire active : ${cleanStart} - ${cleanEnd}`);
  };

  return (
    <View style={styles.sectionWrap}>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
        PLAGE HORAIRE GÉNÉRIQUE (SEMAINE)
      </Text>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <View style={styles.titleRow}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
            Plage horaire de suivi
          </Text>
        </View>

        <View style={styles.inputsRow}>
          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Heure de début</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
              value={startHourInput}
              onChangeText={setStartHourInput}
              placeholder="08:00"
              placeholderTextColor={colors.textMuted}
              accessible={true}
              accessibilityLabel="Heure de début du suivi"
              testID="schedule-start-input"
            />
          </View>
          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Heure de fin</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
              value={endHourInput}
              onChangeText={setEndHourInput}
              placeholder="20:00"
              placeholderTextColor={colors.textMuted}
              accessible={true}
              accessibilityLabel="Heure de fin du suivi"
              testID="schedule-end-input"
            />
          </View>
        </View>

        <Pressable
          onPress={handleSaveDefault}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Enregistrer la plage horaire"
          testID="save-schedule-button"
          style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
        >
          <Text style={styles.primaryBtnText}>Enregistrer la plage horaire</Text>
        </Pressable>
        {Boolean(savedBanner) && (
          <Text style={[styles.savedText, { color: colors.success }]} testID="schedule-saved-confirmation">{savedBanner}</Text>
        )}
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
        PERSONNALISATION PAR JOUR DE LA SEMAINE
      </Text>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <View style={styles.daysBar}>
          {ORDERED_DAYS.map((dayKey) => {
            const d = daysMap[dayKey] || DEFAULT_WEEKLY_SCHEDULE.days[dayKey];
            const isSelected = selectedDayKey === dayKey;
            return (
              <Pressable
                key={dayKey}
                onPress={() => { triggerSelectionHaptic(); setSelectedDayKey(dayKey); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Configurer ${d.label}`}
                style={[styles.dayPill, { backgroundColor: isSelected ? colors.primary : colors.background, borderColor: d.enabled ? colors.primary : colors.separator }]}
              >
                <Text style={[styles.dayPillText, { color: isSelected ? '#FFFFFF' : d.enabled ? colors.text : colors.textMuted }]}>{d.short}</Text>
                <View style={[styles.dayDot, { backgroundColor: d.enabled ? colors.success : colors.textMuted }]} />
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.dayDetailBox, { borderTopColor: colors.separator }]}>
          <View style={styles.switchRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Suivi actif le {activeDay.label}</Text>
            <Switch
              value={activeDay.enabled !== false}
              onValueChange={(val) => { triggerLightHaptic(); onUpdateDay(selectedDayKey, { enabled: val }); }}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityLabel={`Activer le suivi le ${activeDay.label}`}
            />
          </View>

          {activeDay.enabled !== false && (
            <>
              <View style={styles.switchRow}>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>Horaire spécifique ({activeDay.label})</Text>
                <Switch
                  value={Boolean(activeDay.useCustomHours)}
                  onValueChange={(val) => {
                    triggerLightHaptic();
                    onUpdateDay(selectedDayKey, { useCustomHours: val, startHour: activeDay.startHour || schedule.startHour, endHour: activeDay.endHour || schedule.endHour });
                  }}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  accessible={true}
                  accessibilityRole="switch"
                  accessibilityLabel={`Utiliser un horaire spécifique le ${activeDay.label}`}
                />
              </View>

              {activeDay.useCustomHours && (
                <View style={styles.inputsRow}>
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Début ({activeDay.short})</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
                      value={activeDay.startHour}
                      onChangeText={(txt) => onUpdateDay(selectedDayKey, { startHour: txt })}
                      placeholder="09:00"
                      placeholderTextColor={colors.textMuted}
                      accessible={true}
                      accessibilityLabel={`Heure de début pour ${activeDay.label}`}
                    />
                  </View>
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Fin ({activeDay.short})</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
                      value={activeDay.endHour}
                      onChangeText={(txt) => onUpdateDay(selectedDayKey, { endHour: txt })}
                      placeholder="18:00"
                      placeholderTextColor={colors.textMuted}
                      accessible={true}
                      accessibilityLabel={`Heure de fin pour ${activeDay.label}`}
                    />
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 8 },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 16, borderCurve: 'continuous', padding: 16, borderWidth: StyleSheet.hairlineWidth, marginBottom: 18 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  inputsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  fieldCol: { flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, borderCurve: 'continuous', paddingHorizontal: 12, fontSize: 15, fontVariant: ['tabular-nums'] },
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
