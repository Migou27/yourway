import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from './GlassCard';
import { useTheme } from '../context/ThemeContext';
import { spacing, radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function HomeConfigSummary({ todaySchedule, activeZonesCount, onNavigateRules }) {
  const { colors, isDark } = useTheme();
  const scheduleValue = todaySchedule.enabled ? `${todaySchedule.startHour} – ${todaySchedule.endHour}` : 'Désactivé';

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => { triggerSelectionHaptic(); onNavigateRules('hours'); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel={`Modifier la plage horaire du jour ${scheduleValue}`}
        style={({ pressed }) => [styles.flexOne, { opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        <GlassCard borderRadius={radius.lg} contentStyle={styles.tile}>
          <View style={[styles.iconBox, { backgroundColor: colors.primaryLight, borderColor: isDark ? 'rgba(47, 140, 255, 0.35)' : 'rgba(0, 87, 217, 0.2)' }]}>
            <Ionicons name="time" size={19} color={colors.primary} />
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>{scheduleValue}</Text>
            <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>Plage · {todaySchedule.dayLabel}</Text>
          </View>
        </GlassCard>
      </Pressable>

      <Pressable
        onPress={() => { triggerSelectionHaptic(); onNavigateRules('zones'); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel={`Gérer les ${activeZonesCount} zones privées`}
        style={({ pressed }) => [styles.flexOne, { opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        <GlassCard borderRadius={radius.lg} contentStyle={styles.tile}>
          <View style={[styles.iconBox, { backgroundColor: colors.dangerLight, borderColor: isDark ? 'rgba(255, 90, 82, 0.35)' : 'rgba(200, 30, 30, 0.2)' }]}>
            <Ionicons name="shield" size={19} color={colors.danger} />
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
              {activeZonesCount} {activeZonesCount > 1 ? 'zones privées' : 'zone privée'}
            </Text>
            <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>Pause automatique</Text>
          </View>
        </GlassCard>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  flexOne: { flex: 1 },
  tile: { minHeight: 74, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: { width: 38, height: 38, borderRadius: 11, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  textCol: { flex: 1 },
  tileValue: { ...typography.headline, fontSize: 14, ...typography.tabular },
  tileLabel: { fontSize: 11, marginTop: 2 },
});
