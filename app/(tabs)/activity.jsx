import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import SegmentedControl from '../../src/components/SegmentedControl';
import ActivityMapCard from '../../src/components/ActivityMapCard';
import HeroPathScrubber from '../../src/components/HeroPathScrubber';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { prepareTrajectory, computeReplayFrame } from '../../src/utils/replayEngine';
import { exportAndShareTrip } from '../../src/services/tripExportService';
import { typography } from '../../src/theme/tokens';
import { triggerSelectionHaptic, triggerLightHaptic } from '../../src/utils/haptics';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour', cloudOnly: false },
  { key: 'week', label: 'Semaine', cloudOnly: false },
  { key: 'month', label: 'Mois', cloudOnly: true },
];
const SPEED_OPTIONS = [1, 2, 4];

export default function ActivityScreen({ isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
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

  const promptCloudAccount = (featureTitle) => Alert.alert(
    `${featureTitle} · Compte requis`,
    'Créez un compte gratuit pour consulter votre historique mensuel, exporter vos trajets et sauvegarder vos données en toute confidentialité.',
    [{ text: 'Plus tard', style: 'cancel' }, { text: 'Créer un compte', onPress: () => router.push('/(auth)/register') }]
  );

  const handleSelectPeriod = (option) => {
    triggerSelectionHaptic();
    if (option.cloudOnly && !isAuthenticated) { promptCloudAccount('Historique mensuel'); return; }
    setIsPlaying(false); setSelectedPeriod(option.key); setProgress(1); setIsFreeCamera(false);
  };

  const handleExportTrip = () => {
    triggerLightHaptic();
    if (!isAuthenticated) { promptCloudAccount('Export de parcours'); return; }
    if (!summary.points || summary.points.length === 0) {
      Alert.alert('Aucun tracé', 'Aucun déplacement enregistré sur cette période à exporter.'); return;
    }
    const label = selectedDateKey || availableDates[0] || selectedPeriod;
    Alert.alert('Exporter le parcours', `Choisissez le format souhaité pour ${label} :`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Fichier GPS (.gpx)', onPress: () => exportAndShareTrip(label, summary.points, 'gpx') },
      { text: 'Données complètes (.json)', onPress: () => exportAndShareTrip(label, summary.points, 'json') },
    ]);
  };

  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];
  const onPrimary = colors.onPrimary || '#FFFFFF';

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
            <BlurView intensity={85} tint={isDark ? 'dark' : 'light'} style={[styles.topFloatingMenu, { borderColor: colors.glassBorder || colors.separator }]}>
              <LinearGradient colors={isDark ? ['rgba(20, 32, 56, 0.78)', 'rgba(11, 20, 36, 0.86)'] : ['rgba(255, 255, 255, 0.88)', 'rgba(242, 247, 255, 0.82)']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
              <View pointerEvents="none" style={[styles.topSheen, { backgroundColor: colors.specHighlight || 'rgba(255,255,255,0.22)' }]} />

              <View style={styles.headerRow}>
                <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">Mon activité</Text>
                <Pressable
                  onPress={handleExportTrip}
                  accessible={true} accessibilityRole="button"
                  accessibilityLabel={isAuthenticated ? 'Exporter le parcours en GPX ou JSON' : 'Export GPX verrouillé, créer un compte Cloud'}
                  testID="activity-export-button"
                  style={({ pressed }) => [styles.exportBtn, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator, opacity: pressed ? 0.75 : 1 }]}
                >
                  <Ionicons name={isAuthenticated ? 'share-outline' : 'lock-closed-outline'} size={18} color={colors.text} />
                </Pressable>
              </View>

              <SegmentedControl
                selectedKey={selectedPeriod}
                onSelect={handleSelectPeriod}
                accessibilityLabel="Sélecteur de période Jour, Semaine ou Mois"
                options={PERIOD_OPTIONS.map((o) => ({
                  ...o,
                  locked: o.cloudOnly && !isAuthenticated,
                  testID: `period-selector-${o.key}`,
                  accessibilityLabel: o.cloudOnly && !isAuthenticated ? `${o.label}, nécessite un compte` : `Afficher l'activité par ${o.label}`,
                }))}
              />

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
            </BlurView>
          </SafeAreaView>

          <View pointerEvents="box-none" style={[styles.bottomFloatingWrap, { bottom: Math.max(12, insets.bottom + 4) + 76 }]}>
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
  topFloatingMenu: { marginTop: 6, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden', gap: 10 },
  topSheen: { position: 'absolute', top: 0, left: 24, right: 24, height: 1, zIndex: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exportBtn: { minWidth: 44, minHeight: 44, borderRadius: 22, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  title: { ...typography.largeTitle, fontSize: 25 },
  daysRow: { gap: 8, paddingTop: 2 },
  dayChip: { minHeight: 40, paddingHorizontal: 15, borderRadius: 20, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  dayChipText: { fontSize: 13, fontWeight: '700', ...typography.tabular },
  bottomFloatingWrap: { position: 'absolute', left: 12, right: 12, zIndex: 10 },
});
