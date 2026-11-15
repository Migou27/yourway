import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function HomeConfigSummary({
  todaySchedule,
  activeZonesCount,
  onNavigateRules,
}) {
  const { colors } = useTheme();
  const scheduleValue = todaySchedule.enabled
    ? `${todaySchedule.startHour} – ${todaySchedule.endHour}`
    : 'Désactivé';

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onNavigateRules();
        }}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`Modifier la plage horaire du jour ${scheduleValue}`}
        style={({ pressed }) => [
          styles.tile,
          {
            backgroundColor: colors.card,
            borderColor: colors.separator,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <View style={styles.tileTop}>
          <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
        </View>
        <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
          {scheduleValue}
        </Text>
        <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          Plage · {todaySchedule.dayLabel}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onNavigateRules();
        }}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`Gérer les ${activeZonesCount} zones de non-suivi`}
        style={({ pressed }) => [
          styles.tile,
          {
            backgroundColor: colors.card,
            borderColor: colors.separator,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <View style={styles.tileTop}>
          <View style={[styles.iconBox, { backgroundColor: colors.dangerLight }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.danger} />
          </View>
          <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
        </View>
        <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
          {activeZonesCount} {activeZonesCount > 1 ? 'zones actives' : 'zone active'}
        </Text>
        <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          Zones de non-suivi
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  tile: {
    flex: 1,
    minHeight: 104,
    padding: 14,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'space-between',
  },
  tileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderCurve: 'continuous',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileValue: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  tileLabel: {
    fontSize: 12,
    marginTop: 2,
  },
});
