import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { spacing, radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function HomeConfigSummary({ todaySchedule, activeZonesCount, onNavigateRules }) {
  const { colors } = useTheme();
  const scheduleValue = todaySchedule.enabled ? `${todaySchedule.startHour} – ${todaySchedule.endHour}` : 'Désactivé';

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => { triggerSelectionHaptic(); onNavigateRules('hours'); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel={`Modifier la plage horaire du jour ${scheduleValue}`}
        style={({ pressed }) => [
          styles.tile,
          { backgroundColor: pressed ? colors.surfaceSecondary : colors.card, borderColor: colors.glassBorder || colors.separator },
        ]}
      >
        <View style={styles.tileTop}>
          <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
        </View>
        <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>{scheduleValue}</Text>
        <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>Plage · {todaySchedule.dayLabel}</Text>
      </Pressable>

      <Pressable
        onPress={() => { triggerSelectionHaptic(); onNavigateRules('zones'); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel={`Gérer les ${activeZonesCount} zones privées`}
        style={({ pressed }) => [
          styles.tile,
          { backgroundColor: pressed ? colors.surfaceSecondary : colors.card, borderColor: colors.glassBorder || colors.separator },
        ]}
      >
        <View style={styles.tileTop}>
          <View style={[styles.iconBox, { backgroundColor: colors.dangerLight }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.danger} />
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
        </View>
        <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
          {activeZonesCount} {activeZonesCount > 1 ? 'zones privées' : 'zone privée'}
        </Text>
        <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>Pause automatique</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  tile: { flex: 1, minHeight: 106, padding: 14, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  iconBox: { width: 34, height: 34, borderRadius: radius.sm, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  tileValue: { ...typography.headline, ...typography.tabular },
  tileLabel: { fontSize: 12, marginTop: 2 },
});
