import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import ActivityMapCard from '../../src/components/ActivityMapCard';
import HeroPathScrubber, { SPEED_OPTIONS } from '../../src/components/HeroPathScrubber';
import { useTheme } from '../../src/context/ThemeContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { computeReplayFrame } from '../../src/utils/replayEngine';
import { triggerSelectionHaptic } from '../../src/utils/haptics';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
];

export default function ActivityScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
}) {
  const { colors } = useTheme();
  const [selectedPeriod, setSelectedPeriod] = useState('day');
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [progress, setProgress] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);

  const { data, status, error, isOffline: hookOffline, refetch } = useDailyActivity(
    selectedPeriod,
    selectedDateKey
  );
  const { summary, availableDates } = data;
  const playbackSpeed = SPEED_OPTIONS[speedIndex] || 1;

  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isEmpty = propEmpty !== undefined ? propEmpty : status === 'empty';
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  useEffect(() => {
    if (!isPlaying) return undefined;
    const step = 0.015 * playbackSpeed;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return prev + step;
      });
    }, 80);
    return () => clearInterval(interval);
  }, [isPlaying, playbackSpeed]);

  const frame = useMemo(() => computeReplayFrame(summary.points, progress), [summary.points, progress]);

  const handleTogglePlay = () => {
    if (!isPlaying && progress >= 0.99) setProgress(0);
    setIsPlaying((prev) => !prev);
  };

  const handleStep = (direction) => {
    setIsPlaying(false);
    const totalSegments = Math.max(1, summary.pointCount - 1);
    const nextIdx = Math.max(0, Math.min(totalSegments, frame.currentIndex + direction));
    setProgress(nextIdx / totalSegments);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.topHeader}>
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">Mon activité</Text>
        <View
          style={[styles.segmentedControl, { backgroundColor: colors.surfaceSecondary }]}
          accessible={true}
          accessibilityRole="tablist"
          accessibilityLabel="Sélecteur de période Jour, Semaine ou Mois"
        >
          {PERIOD_OPTIONS.map((option) => {
            const isSelected = selectedPeriod === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => {
                  triggerSelectionHaptic();
                  setIsPlaying(false);
                  setSelectedPeriod(option.key);
                  setProgress(1);
                }}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Afficher l'activité par ${option.label}`}
                testID={`period-selector-${option.key}`}
                style={[styles.segmentButton, isSelected && { backgroundColor: colors.card }]}
              >
                <Text style={[styles.segmentText, { color: isSelected ? colors.primary : colors.textSecondary, fontWeight: isSelected ? '700' : '500' }]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {selectedPeriod === 'day' && availableDates.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
            {availableDates.map((dateStr, idx) => {
              const activeDate = selectedDateKey || availableDates[0];
              const isSelected = activeDate === dateStr;
              const label = idx === 0 ? `Aujourd’hui (${dateStr.slice(5)})` : idx === 1 ? `Hier (${dateStr.slice(5)})` : dateStr;
              return (
                <Pressable
                  key={dateStr}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setIsPlaying(false);
                    setSelectedDateKey(dateStr);
                    setProgress(1);
                  }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Sélectionner le jour ${label}`}
                  style={[styles.dayChip, { backgroundColor: isSelected ? colors.primary : colors.card, borderColor: colors.separator }]}
                >
                  <Text style={[styles.dayChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <ScreenStateWrapper
        isLoading={isLoading}
        isError={isError}
        isEmpty={isEmpty}
        isOffline={isOffline}
        errorMessage={error || undefined}
        emptyMessage="Aucun parcours enregistré sur cette période."
        onRetry={refetch}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <ActivityMapCard
            allPoints={summary.points}
            traversedPoints={frame.traversedPoints}
            firstPoint={summary.firstPoint}
            lastPoint={summary.lastPoint}
            currentPosition={frame.currentPosition}
            currentTimeFormatted={frame.currentTimeFormatted}
            currentLabel={frame.currentLabel}
            isPlaying={isPlaying}
          />
          <HeroPathScrubber
            progress={progress}
            onSeek={(ratio) => { setIsPlaying(false); setProgress(ratio); }}
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            playbackSpeed={playbackSpeed}
            onCycleSpeed={() => setSpeedIndex((prev) => (prev + 1) % SPEED_OPTIONS.length)}
            onStepBack={() => handleStep(-1)}
            onStepForward={() => handleStep(1)}
            firstActivityTime={summary.firstActivityTime}
            lastActivityTime={summary.lastActivityTime}
            currentTimeFormatted={frame.currentTimeFormatted}
            cumulativeDistanceKm={frame.cumulativeDistanceKm}
            totalDistanceKm={summary.totalDistanceKm}
            pointCount={summary.pointCount}
            currentIndex={frame.currentIndex}
          />
          <View style={[styles.summaryGrid, { backgroundColor: colors.card, borderColor: colors.separator }]}>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Première activité</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{summary.firstActivityTime || '--:--'}</Text>
            </View>
            <View style={[styles.summaryCol, styles.summaryColBorder, { borderColor: colors.separator }]}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Dernière activité</Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{summary.lastActivityTime || '--:--'}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Distance totale parcourue</Text>
              <Text style={[styles.summaryValue, { color: colors.primary }]}>{summary.totalDistanceKm} km</Text>
            </View>
          </View>
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topHeader: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.4, marginBottom: 10 },
  segmentedControl: { flexDirection: 'row', borderRadius: 12, borderCurve: 'continuous', padding: 3 },
  segmentButton: { flex: 1, minHeight: 40, borderRadius: 9, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  segmentText: { fontSize: 14 },
  daysRow: { gap: 8, paddingTop: 10 },
  dayChip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  dayChipText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 28 },
  summaryGrid: { flexDirection: 'row', borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14 },
  summaryCol: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  summaryColBorder: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  summaryLabel: { fontSize: 11, textAlign: 'center', marginBottom: 4 },
  summaryValue: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
