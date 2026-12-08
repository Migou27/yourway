import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import ActivityMapCard from '../../src/components/ActivityMapCard';
import ActivityTopOverlay from '../../src/components/ActivityTopOverlay';
import HeroPathScrubber from '../../src/components/HeroPathScrubber';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { prepareTrajectory, computeReplayFrame } from '../../src/utils/replayEngine';
import { exportAndShareTrip } from '../../src/services/tripExportService';
import { triggerSelectionHaptic, triggerLightHaptic } from '../../src/utils/haptics';

const SPEED_OPTIONS = [1, 1.5, 2];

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
  const [isFocusing, setIsFocusing] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [cameraMode, setCameraMode] = useState('overview');
  const [fitSignal, setFitSignal] = useState(0);
  const [flyInRequest, setFlyInRequest] = useState(null);
  const activeFlyIdRef = useRef(null);
  const progressRef = useRef(1);
  progressRef.current = progress;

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
    let rafId = null;
    let lastTs = null;
    const durationSec = Math.max(10, preparedTrajectory.recommendedDurationSec || 18);

    const tick = (nowTs) => {
      if (lastTs === null) lastTs = nowTs;
      const dtSec = Math.min(0.1, Math.max(0.004, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      const next = progressRef.current + (dtSec * playbackSpeed) / durationSec;
      if (next >= 1) {
        progressRef.current = 1;
        setProgress(1);
        setIsPlaying(false);
        setCameraMode('overview');
        setFitSignal((v) => v + 1);
        return;
      }
      progressRef.current = next;
      setProgress(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => { if (rafId !== null) cancelAnimationFrame(rafId); };
  }, [isPlaying, playbackSpeed, preparedTrajectory.recommendedDurationSec]);

  const promptCloudAccount = useCallback((featureTitle) => Alert.alert(
    `${featureTitle} · Compte requis`,
    'Créez un compte gratuit pour consulter votre historique mensuel, exporter vos trajets et sauvegarder vos données en toute confidentialité.',
    [{ text: 'Plus tard', style: 'cancel' }, { text: 'Créer un compte', onPress: () => router.push('/(auth)/register') }]
  ), [router]);

  const cancelPendingFocus = useCallback(() => {
    activeFlyIdRef.current = null;
    setIsFocusing(false);
    setFlyInRequest(null);
  }, []);

  const handleFlyInComplete = useCallback((completedId) => {
    if (completedId !== activeFlyIdRef.current) return;
    activeFlyIdRef.current = null;
    setFlyInRequest(null);
    setIsFocusing(false);
    setIsPlaying(true);
  }, []);

  const handleChangeCameraMode = useCallback((nextMode) => {
    if (nextMode === 'free' || nextMode === 'overview') cancelPendingFocus();
    setCameraMode(nextMode);
  }, [cancelPendingFocus]);

  const handleSelectPeriod = useCallback((option) => {
    triggerSelectionHaptic();
    if (option.cloudOnly && !isAuthenticated) { promptCloudAccount('Historique mensuel'); return; }
    cancelPendingFocus(); setIsPlaying(false); setSelectedPeriod(option.key); setProgress(1); setCameraMode('overview'); setFitSignal((v) => v + 1);
  }, [isAuthenticated, promptCloudAccount, cancelPendingFocus]);

  const handleSelectDate = useCallback((dateStr) => {
    triggerSelectionHaptic();
    cancelPendingFocus(); setIsPlaying(false); setSelectedDateKey(dateStr); setProgress(1); setCameraMode('overview'); setFitSignal((v) => v + 1);
  }, [cancelPendingFocus]);

  const handleExportTrip = useCallback(() => {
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
  }, [isAuthenticated, promptCloudAccount, summary.points, selectedDateKey, availableDates, selectedPeriod]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenStateWrapper
        isLoading={isLoading} isError={isError} isEmpty={isEmpty} isOffline={isOffline}
        errorMessage={error || undefined} emptyMessage="Aucun parcours enregistré sur cette période." onRetry={refetch}
      >
        <View style={styles.mapStage}>
          <ActivityMapCard
            allPoints={summary.points} precomputedSegments={preparedTrajectory.precomputedSegments}
            activeSegments={frame.activeSegments} firstPoint={summary.firstPoint} lastPoint={summary.lastPoint}
            currentPosition={frame.currentPosition} currentLocation={currentLocation}
            currentTimeFormatted={frame.currentTimeFormatted} currentLabel={frame.currentLabel}
            speedKmh={frame.speedKmh} transportMode={frame.transportMode} targetAltitude={frame.targetAltitude}
            isPlaying={isPlaying} cameraMode={cameraMode} onChangeCameraMode={handleChangeCameraMode}
            fitSignal={fitSignal} flyInRequest={flyInRequest} onFlyInComplete={handleFlyInComplete}
          />

          <ActivityTopOverlay
            colors={colors} isDark={isDark} isAuthenticated={isAuthenticated}
            selectedPeriod={selectedPeriod} selectedDateKey={selectedDateKey} availableDates={availableDates}
            onSelectPeriod={handleSelectPeriod} onSelectDate={handleSelectDate} onExportTrip={handleExportTrip}
          />

          <View pointerEvents="box-none" style={[styles.bottomFloatingWrap, { bottom: Math.max(12, insets.bottom + 4) + 78 }]}>
            <HeroPathScrubber
              progress={progress}
              onSeek={(ratio) => { cancelPendingFocus(); if (isPlaying) setIsPlaying(false); setProgress(ratio); if (cameraMode === 'overview') setCameraMode('follow'); }}
              isPlaying={isPlaying || isFocusing}
              onTogglePlay={() => {
                if (isPlaying || isFocusing) { cancelPendingFocus(); setIsPlaying(false); return; }
                const restarting = progress >= 0.99;
                const startProgress = restarting ? 0 : progress;
                if (restarting) { progressRef.current = 0; setProgress(0); }
                const startFrame = computeReplayFrame(preparedTrajectory, startProgress);
                const needsInitialZoom = cameraMode !== 'follow' || restarting;
                setCameraMode('follow');
                if (needsInitialZoom && startFrame.currentPosition) {
                  const id = Date.now();
                  activeFlyIdRef.current = id;
                  setIsFocusing(true);
                  setFlyInRequest({
                    id, position: startFrame.currentPosition, speedKmh: startFrame.speedKmh,
                    transportMode: startFrame.transportMode, targetAltitude: startFrame.targetAltitude,
                  });
                } else {
                  setIsPlaying(true);
                }
              }}
              playbackSpeed={playbackSpeed}
              onCycleSpeed={() => setPlaybackSpeed((p) => SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(p) + 1) % SPEED_OPTIONS.length])}
              firstActivityTime={summary.firstActivityTime} lastActivityTime={summary.lastActivityTime}
              currentTimeFormatted={frame.currentTimeFormatted} currentLabel={frame.currentLabel}
              cumulativeDistanceKm={frame.cumulativeDistanceKm} totalDistanceKm={summary.totalDistanceKm}
              pointCount={summary.pointCount} speedKmh={frame.speedKmh} transportMode={frame.transportMode}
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
  bottomFloatingWrap: { position: 'absolute', left: 10, right: 10, zIndex: 10 },
});
