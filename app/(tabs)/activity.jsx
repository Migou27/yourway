import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import ActivityMapCard from '../../src/components/ActivityMapCard';
import HeroPathScrubber from '../../src/components/HeroPathScrubber';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { prepareTrajectory, computeReplayFrame } from '../../src/utils/replayEngine';
import { exportAndShareTrip } from '../../src/services/tripExportService';
import { triggerSelectionHaptic, triggerLightHaptic } from '../../src/utils/haptics';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour', cloudOnly: false },
  { key: 'week', label: 'Semaine', cloudOnly: false },
  { key: 'month', label: 'Mois', cloudOnly: true },
];
const SPEED_OPTIONS = [1, 2, 4];

export default function ActivityScreen({ isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline }) {
  const { colors, isDark } = useTheme();
  const { isAuthenticated } = useAuth();
  const { loadMockData } = useTracking();
  const router = useRouter();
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

  const promptCloudAccount = (featureTitle) => {
    Alert.alert(
      `${featureTitle} · Compte Cloud requis`,
      'Créez un compte YourWay gratuit (chiffrement E2EE) pour débloquer l’historique mensuel, l’export GPX/JSON et la sauvegarde multi-appareils.',
      [{ text: 'Plus tard', style: 'cancel' }, { text: 'Créer un compte', onPress: () => router.push('/(auth)/register') }]
    );
  };

  const handleSelectPeriod = (option) => {
    triggerSelectionHaptic();
    if (option.cloudOnly && !isAuthenticated) { promptCloudAccount('Historique mensuel'); return; }
    setIsPlaying(false); setSelectedPeriod(option.key); setProgress(1); setIsFreeCamera(false);
  };

  const handleExportTrip = () => {
    triggerLightHaptic();
    if (!isAuthenticated) { promptCloudAccount('Export GPX / JSON'); return; }
    if (!summary.points || summary.points.length === 0) {
      Alert.alert('Aucun tracé', 'Aucun point GPS enregistré sur cette période à exporter.'); return;
    }
    const label = selectedDateKey || availableDates[0] || selectedPeriod;
    Alert.alert('Exporter le parcours', `Choisissez le format d’export pour ${label} (${summary.pointCount} pts) :`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'GPX (Apple Plans / Strava)', onPress: () => exportAndShareTrip(label, summary.points, 'gpx') },
      { text: 'JSON brut', onPress: () => exportAndShareTrip(label, summary.points, 'json') },
    ]);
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
            <BlurView intensity={80} tint={isDark ? 'dark' : 'light'} style={[styles.topFloatingMenu, { borderColor: colors.separator, backgroundColor: isDark ? 'rgba(28,28,30,0.82)' : 'rgba(255,255,255,0.88)' }]}>
              <View style={styles.headerRow}>
                <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">Mon activité</Text>
                <Pressable
                  onPress={handleExportTrip}
                  accessible={true} accessibilityRole="button"
                  accessibilityLabel={isAuthenticated ? 'Exporter le parcours en GPX ou JSON' : 'Export GPX verrouillé, créer un compte Cloud'}
                  testID="activity-export-button"
                  style={({ pressed }) => [styles.exportBtn, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.75 : 1 }]}
                >
                  <Ionicons name={isAuthenticated ? 'share-outline' : 'lock-closed-outline'} size={18} color={colors.primary} />
                </Pressable>
              </View>

              <View style={[styles.segmentedControl, { backgroundColor: colors.surfaceSecondary }]} accessible={true} accessibilityRole="tablist" accessibilityLabel="Sélecteur de période Jour, Semaine ou Mois">
                {PERIOD_OPTIONS.map((option) => {
                  const isSelected = selectedPeriod === option.key;
                  const locked = option.cloudOnly && !isAuthenticated;
                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => handleSelectPeriod(option)}
                      accessible={true} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={locked ? `${option.label}, nécessite un compte Cloud` : `Afficher l'activité par ${option.label}`}
                      testID={`period-selector-${option.key}`}
                      style={[styles.segmentButton, isSelected && { backgroundColor: colors.card }]}
                    >
                      {locked && <Ionicons name="lock-closed" size={11} color={colors.textMuted} />}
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
                    const isSelected = (selectedDateKey || availableDates[0]) === dateStr;
                    const label = idx === 0 ? `Aujourd’hui (${dateStr.slice(5)})` : idx === 1 ? `Hier (${dateStr.slice(5)})` : dateStr;
                    return (
                      <Pressable
                        key={dateStr}
                        onPress={() => { triggerSelectionHaptic(); setIsPlaying(false); setSelectedDateKey(dateStr); setProgress(1); setIsFreeCamera(false); }}
                        accessible={true} accessibilityRole="button" accessibilityState={{ selected: isSelected }} accessibilityLabel={`Sélectionner le jour ${label}`}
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
              progress={progress} onSeek={(ratio) => { if (isPlaying) setIsPlaying(false); setProgress(ratio); }}
              isPlaying={isPlaying} onTogglePlay={() => { if (isPlaying) setIsPlaying(false); else { if (progress >= 0.99) setProgress(0); setIsPlaying(true); } }}
              playbackSpeed={playbackSpeed} onCycleSpeed={() => setPlaybackSpeed((p) => SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(p) + 1) % SPEED_OPTIONS.length])}
              firstActivityTime={summary.firstActivityTime} lastActivityTime={summary.lastActivityTime}
              currentTimeFormatted={frame.currentTimeFormatted} currentLabel={frame.currentLabel}
              cumulativeDistanceKm={frame.cumulativeDistanceKm} totalDistanceKm={summary.totalDistanceKm}
              pointCount={summary.pointCount} onLoadMockData={loadMockData}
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
  topFloatingMenu: { marginTop: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exportBtn: { minWidth: 44, minHeight: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  segmentedControl: { flexDirection: 'row', borderRadius: 12, borderCurve: 'continuous', padding: 3 },
  segmentButton: { flex: 1, minHeight: 44, borderRadius: 9, borderCurve: 'continuous', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  segmentText: { fontSize: 14 },
  daysRow: { gap: 8, paddingTop: 2 },
  dayChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  dayChipText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  bottomFloatingWrap: { position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 10 },
});
