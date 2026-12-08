import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import SegmentedControl from './SegmentedControl';
import { typography } from '../theme/tokens';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour', cloudOnly: false },
  { key: 'week', label: 'Semaine', cloudOnly: false },
  { key: 'month', label: 'Mois', cloudOnly: true },
];

const ActivityTopOverlay = React.memo(function ActivityTopOverlay({
  colors, isDark, isAuthenticated, selectedPeriod, selectedDateKey, availableDates,
  onSelectPeriod, onSelectDate, onExportTrip,
}) {
  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];
  const onPrimary = colors.onPrimary || '#FFFFFF';

  return (
    <SafeAreaView pointerEvents="box-none" style={styles.topOverlaySafe} edges={['top']}>
      <LiquidGlassSurface glassEffectStyle="regular" style={styles.topFloatingMenu}>
        <View style={styles.controlsRow}>
          <View style={styles.segmentedWrap}>
            <SegmentedControl
              selectedKey={selectedPeriod}
              onSelect={onSelectPeriod}
              accessibilityLabel="Sélecteur de période Jour, Semaine ou Mois"
              options={PERIOD_OPTIONS.map((o) => ({
                ...o,
                locked: o.cloudOnly && !isAuthenticated,
                testID: `period-selector-${o.key}`,
                accessibilityLabel: o.cloudOnly && !isAuthenticated ? `${o.label}, nécessite un compte` : `Afficher l'activité par ${o.label}`,
              }))}
            />
          </View>
          <Pressable
            onPress={onExportTrip}
            accessible={true} accessibilityRole="button"
            accessibilityLabel={isAuthenticated ? 'Exporter le parcours en GPX ou JSON' : 'Export GPX verrouillé, créer un compte Cloud'}
            testID="activity-export-button"
            style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}
          >
            <LiquidGlassSurface isInteractive={true} glassEffectStyle="regular" style={styles.exportBtn}>
              <Ionicons name={isAuthenticated ? 'share-outline' : 'lock-closed-outline'} size={18} color={colors.text} />
            </LiquidGlassSurface>
          </Pressable>
        </View>

        {selectedPeriod === 'day' && availableDates.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
            {availableDates.map((dateStr, idx) => {
              const isSelected = (selectedDateKey || availableDates[0]) === dateStr;
              const label = idx === 0 ? `Auj. (${dateStr.slice(5)})` : idx === 1 ? `Hier (${dateStr.slice(5)})` : dateStr.slice(5);
              return (
                <Pressable
                  key={dateStr}
                  onPress={() => onSelectDate(dateStr)}
                  hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                  accessible={true} accessibilityRole="button" accessibilityState={{ selected: isSelected }} accessibilityLabel={`Sélectionner le jour ${label}`}
                >
                  {isSelected ? (
                    <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dayChip}>
                      <Text style={[styles.dayChipText, { color: onPrimary }]}>{label}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[styles.dayChip, { backgroundColor: isDark ? 'rgba(13, 24, 44, 0.7)' : colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator, borderWidth: 1 }]}>
                      <Text style={[styles.dayChipText, { color: colors.text }]}>{label}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </LiquidGlassSurface>
    </SafeAreaView>
  );
});

export default ActivityTopOverlay;

const styles = StyleSheet.create({
  topOverlaySafe: { position: 'absolute', top: 0, left: 10, right: 10, zIndex: 10 },
  topFloatingMenu: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 20, gap: 6 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  segmentedWrap: { flex: 1 },
  exportBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  daysRow: { gap: 6, paddingTop: 2 },
  dayChip: { minHeight: 32, paddingHorizontal: 12, borderRadius: 16, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  dayChipText: { fontSize: 12, fontWeight: '700', ...typography.tabular },
});
