import React, { useRef } from 'react';
import { View, Text, Pressable, PanResponder, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic, triggerLightHaptic } from '../utils/haptics';

function getModeMeta(transportMode, speedKmh) {
  if (transportMode === 'transit') return { icon: 'train-outline', text: speedKmh > 3 ? `${speedKmh} km/h` : 'Transport' };
  if (transportMode === 'vehicle') return { icon: 'car-outline', text: `${speedKmh} km/h` };
  if (transportMode === 'dashed') return { icon: 'radio-outline', text: 'Estimé' };
  if (transportMode === 'break') return { icon: 'pause-circle-outline', text: 'Pause' };
  return { icon: 'walk-outline', text: speedKmh > 1 ? `${speedKmh} km/h` : 'Marche' };
}

export default function HeroPathScrubber({
  progress, onSeek, isPlaying = false, onTogglePlay, playbackSpeed = 1, onCycleSpeed,
  firstActivityTime, lastActivityTime, currentTimeFormatted, currentLabel,
  cumulativeDistanceKm, totalDistanceKm, pointCount, speedKmh = 0, transportMode = 'walk', onLoadMockData,
}) {
  const { colors, isDark } = useTheme();
  const trackWidthRef = useRef(280);
  const grantStartXRef = useRef(0);
  const onSeekRef = useRef(onSeek);
  const lastHapticStepRef = useRef(20);
  onSeekRef.current = onSeek;

  const commitTouchX = (x) => {
    const clampedRatio = Math.max(0, Math.min(1, x / Math.max(1, trackWidthRef.current)));
    const step20 = Math.round(clampedRatio * 20);
    if (step20 !== lastHapticStepRef.current) {
      lastHapticStepRef.current = step20;
      triggerSelectionHaptic();
    }
    if (typeof onSeekRef.current === 'function') onSeekRef.current(clampedRatio);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        grantStartXRef.current = evt.nativeEvent.locationX || 0;
        commitTouchX(grantStartXRef.current);
      },
      onPanResponderMove: (_evt, gestureState) => commitTouchX(grantStartXRef.current + gestureState.dx),
    })
  ).current;

  const safeProgress = Math.max(0, Math.min(1, Number(progress) || 0));
  const fillPercent = `${(safeProgress * 100).toFixed(1)}%`;
  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];
  const accentGradient = colors.accentGradient || ['#2F8CFF', '#2ED598'];
  const modeMeta = getModeMeta(transportMode, speedKmh);
  const isTransitNow = transportMode === 'transit' || transportMode === 'vehicle';
  const modeColor = isTransitNow ? colors.primary : (colors.walk || colors.primary);
  const timeRange = firstActivityTime && lastActivityTime ? `${firstActivityTime}–${lastActivityTime}` : '';

  return (
    <LiquidGlassSurface glassEffectStyle="regular" style={styles.sheet}>
      {pointCount === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucun tracé sur cette période</Text>
          {onLoadMockData && (
            <Pressable
              onPress={() => { triggerSuccessHaptic(); onLoadMockData(); }}
              accessible={true} accessibilityRole="button" accessibilityLabel="Charger les données de démonstration"
              style={({ pressed }) => [styles.mockBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={[styles.mockBtnText, { color: colors.onPrimary || '#FFFFFF' }]}>Voir un exemple</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={styles.topRow}>
            <Pressable
              onPress={() => { triggerLightHaptic(); if (typeof onTogglePlay === 'function') onTogglePlay(); }}
              accessible={true} accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Mettre en pause la lecture du parcours' : 'Lancer la lecture fluide du parcours'}
              testID="hero-path-play-btn"
              style={({ pressed }) => [styles.playShadow, { shadowColor: colors.primary, opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
            >
              <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.playBtn}>
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color={colors.onPrimary || '#FFFFFF'} />
              </LinearGradient>
            </Pressable>

            <View style={styles.midCol}>
              <View style={styles.timeBadgeRow}>
                <Text style={[styles.timeText, { color: colors.text }]}>{currentTimeFormatted}</Text>
                {onCycleSpeed && (
                  <Pressable
                    onPress={() => { triggerSelectionHaptic(); onCycleSpeed(); }}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    accessible={true} accessibilityRole="button" accessibilityLabel={`Vitesse de lecture ${String(playbackSpeed).replace('.', ',')}x`}
                    testID="hero-path-speed-btn"
                    style={[styles.speedChip, { backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator }]}
                  >
                    <Text style={[styles.speedText, { color: colors.text }]}>{`${String(playbackSpeed).replace('.', ',')}x`}</Text>
                  </Pressable>
                )}
                <View style={[styles.modeChip, { backgroundColor: isTransitNow ? colors.primaryLight : (colors.walkLight || colors.successLight) }]}>
                  <Ionicons name={modeMeta.icon} size={11} color={modeColor} />
                  <Text style={[styles.modeText, { color: modeColor }]}>{modeMeta.text}</Text>
                </View>
              </View>
              <Text style={[styles.placeText, { color: colors.textSecondary }]} numberOfLines={1}>
                {currentLabel || 'Position enregistrée'}{timeRange ? ` · ${timeRange}` : ''}
              </Text>
            </View>

            <View style={styles.rightCol}>
              <Text style={[styles.distValue, { color: modeColor }]}>{cumulativeDistanceKm} km</Text>
              <Text style={[styles.distTotal, { color: colors.textMuted }]}>/ {totalDistanceKm} km</Text>
            </View>
          </View>

          <View
            style={styles.scrubberHitArea}
            onLayout={(e) => { if (e.nativeEvent.layout.width > 0) trackWidthRef.current = e.nativeEvent.layout.width; }}
            {...panResponder.panHandlers}
            accessible={true} accessibilityRole="adjustable"
            accessibilityLabel={`Barre de défilement temporel à ${currentTimeFormatted}`}
            testID="hero-path-scrubber"
          >
            <View pointerEvents="none" style={[styles.trackBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : colors.surfaceSecondary }]}>
              <LinearGradient colors={accentGradient} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[styles.trackFill, { width: fillPercent }]} />
            </View>
            <View pointerEvents="none" style={[styles.thumb, { left: fillPercent, shadowColor: modeColor }]} />
          </View>
        </>
      )}
    </LiquidGlassSurface>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: 22, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 },
  emptyBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, gap: 10 },
  emptyTitle: { fontSize: 13, fontWeight: '600', flex: 1 },
  mockBtn: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  mockBtnText: { fontSize: 12, fontWeight: '700' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  playShadow: { borderRadius: 22, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8 },
  playBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  midCol: { flex: 1, minWidth: 0 },
  timeBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { ...typography.title, fontSize: 20, lineHeight: 24, ...typography.tabular },
  speedChip: { minHeight: 24, paddingHorizontal: 8, borderRadius: 8, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  speedText: { fontSize: 11, fontWeight: '700', ...typography.tabular },
  modeChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, borderCurve: 'continuous' },
  modeText: { fontSize: 11, fontWeight: '700', ...typography.tabular },
  placeText: { fontSize: 11, fontWeight: '500', marginTop: 2, ...typography.tabular },
  rightCol: { alignItems: 'flex-end' },
  distValue: { ...typography.metricValue, fontSize: 16, lineHeight: 20 },
  distTotal: { fontSize: 11, fontWeight: '600', ...typography.tabular },
  scrubberHitArea: { height: 34, justifyContent: 'center', position: 'relative', marginHorizontal: 4, marginTop: 2 },
  trackBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 3 },
  thumb: { position: 'absolute', width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: '#FFFFFF', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.85, shadowRadius: 6 },
});
