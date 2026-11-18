import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import ActivityMapCard from '../../src/components/ActivityMapCard';
import HeroPathScrubber from '../../src/components/HeroPathScrubber';
import { useTheme } from '../../src/context/ThemeContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { prepareTrajectory, computeReplayFrame } from '../../src/utils/replayEngine';
import { triggerSelectionHaptic } from '../../src/utils/haptics';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
];
const SPEED_OPTIONS = [1, 2, 4];

export default function ActivityScreen({
  isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline,
}) {
  const { colors, isDark } = useTheme();
  const { loadMockData } = useTracking();
  const [selectedPeriod, setSelectedPeriod] = useState('day');
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [progress, setProgress] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFreeCamera, setIsFreeCamera] = useState(false);

  const { data, status, error, isOffline: hookOffline, refetch } = useDailyActivity(selectedPeriod, selectedDateKey);
  const { summary, availableDates, currentLocation } = data;

  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isEmpty = Boolean(propEmpty);
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  const preparedTrajectory = useMemo(() => prepareTrajectory(summary.points), [summary.points]);
  const frame = useMemo(() => computeReplayFrame(preparedTrajectory, progress), [preparedTrajectory, progress]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const step = 0.0045 * playbackSpeed;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 1) { setIsPlaying(false); return 1; }
        return Number((prev + step).toFixed(4));
      });
    }, 45);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed]);

  const handleTogglePlay = () => {
    if (isPlaying) { setIsPlaying(false); return; }
    if (progress >= 0.99) setProgress(0);
    setIsPlaying(true);
  };

  const handleCycleSpeed = () => {
    setPlaybackSpeed((prev) => SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(prev) + 1) % SPEED_OPTIONS.length]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenStateWrapper
        isLoading={isLoading} isError={isError} isEmpty={isEmpty} isOffline={isOffline}
        errorMessage={error || undefined} emptyMessage="Aucun parcours enregistré sur cette période." onRetry={refetch}
      >
        <View style={styles.mapStage}>
          <ActivityMapCard
            allPoints={summary.points} traversedPoints={frame.traversedPoints}
            firstPoint={summary.firstPoint} lastPoint={summary.lastPoint}
            currentPosition={frame.currentPosition} currentLocation={currentLocation}
            currentTimeFormatted={frame.currentTimeFormatted} currentLabel={frame.currentLabel}
            isFreeCamera={isFreeCamera}
            onEnterFreeMode={() => setIsFreeCamera(true)}
            onRecenterCamera={() => setIsFreeCamera(false)}
          />

          <SafeAreaView pointerEvents="box-none" style={styles.topOverlaySafe} edges={['top']}>
            <BlurView
              intensity={80}
              tint={isDark ? 'dark' : 'light'}
              style={[
                styles.topFloatingMenu,
                { borderColor: colors.separator, backgroundColor: isDark ? 'rgba(28,28,30,0.78)' : 'rgba(255,255,255,0.84)' },
              ]}
            >
              <View style={styles.headerRow}>
                <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">Mon activité</Text>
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
                          setIsFreeCamera(false);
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
              </View>

              {selectedPeriod === 'day' && availableDates.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
                  {availableDates.map((dateStr, idx) => {
                    const isSelected = (selectedDateKey || availableDates[0]) === dateStr;
                    const label = idx === 0 ? `Aujourd’hui (${dateStr.slice(5)})` : idx === 1 ? `Hier (${dateStr.slice(5)})` : dateStr;
                    return (
                      <Pressable
                        key={dateStr}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setIsPlaying(false);
                          setSelectedDateKey(dateStr);
                          setProgress(1);
                          setIsFreeCamera(false);
                        }}
                        accessible={true}
                        accessibilityRole="button"
                        accessibilityLabel={`Sélectionner le jour ${label}`}
                        style={[styles.dayChip, { backgroundColor: isSelected ? colors.primary : colors.surfaceSecondary, borderColor: colors.separator }]}
                      >
                        <Text style={[styles.dayChipText, { color: isSelected ? '#FFFFFF' : colors.text }]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </BlurView>
          </SafeAreaView>

          <View pointerEvents="box-none" style={styles.bottomFloatingWrap}>
            <HeroPathScrubber
              progress={progress}
              onSeek={(ratio) => { if (isPlaying) setIsPlaying(false); setProgress(ratio); }}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              playbackSpeed={playbackSpeed}
              onCycleSpeed={handleCycleSpeed}
              firstActivityTime={summary.firstActivityTime}
              lastActivityTime={summary.lastActivityTime}
              currentTimeFormatted={frame.currentTimeFormatted}
              currentLabel={frame.currentLabel}
              cumulativeDistanceKm={frame.cumulativeDistanceKm}
              totalDistanceKm={summary.totalDistanceKm}
              pointCount={summary.pointCount}
              onLoadMockData={loadMockData}
            />
          </View>
        </View>
      </ScreenStateWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mapStage: { flex: 1, width: '100%', height: '100%', position: 'relative' },
  topOverlaySafe: { position: 'absolute', top: 0, left: 12, right: 12, zIndex: 10 },
  topFloatingMenu: { marginTop: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  segmentedControl: { flex: 1, flexDirection: 'row', borderRadius: 11, borderCurve: 'continuous', padding: 3 },
  segmentButton: { flex: 1, minHeight: 36, borderRadius: 8, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  segmentText: { fontSize: 13 },
  daysRow: { gap: 8, paddingTop: 10 },
  dayChip: { minHeight: 34, paddingHorizontal: 12, borderRadius: 17, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  dayChipText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  bottomFloatingWrap: { position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 10 },
});
