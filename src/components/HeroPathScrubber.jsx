import React, { useRef } from 'react';
import { View, Text, Pressable, PanResponder, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic, triggerLightHaptic } from '../utils/haptics';

export default function HeroPathScrubber({
  progress, onSeek, isPlaying = false, onTogglePlay, playbackSpeed = 1, onCycleSpeed,
  firstActivityTime, lastActivityTime, currentTimeFormatted, currentLabel,
  cumulativeDistanceKm, totalDistanceKm, pointCount, onLoadMockData,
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
  const displayPercent = Math.round(safeProgress * 100);
  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];
  const accentGradient = colors.accentGradient || ['#2F8CFF', '#2ED598'];

  return (
    <BlurView intensity={88} tint={isDark ? 'dark' : 'light'} style={[styles.sheet, { borderColor: colors.glassBorder || colors.separator }]}>
      <LinearGradient
        colors={isDark ? ['rgba(20, 32, 56, 0.84)', 'rgba(10, 18, 34, 0.92)'] : ['rgba(255, 255, 255, 0.90)', 'rgba(244, 248, 255, 0.88)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={[styles.topSheen, { backgroundColor: colors.specHighlight || 'rgba(255,255,255,0.22)' }]} />

      <View style={styles.grabberWrap}>
        <View style={[styles.grabber, { backgroundColor: isDark ? 'rgba(255,255,255,0.24)' : colors.separator }]} />
      </View>

      {pointCount === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucun tracé sur cette période</Text>
          {onLoadMockData && (
            <Pressable
              onPress={() => { triggerSuccessHaptic(); onLoadMockData(); }}
              accessible={true} accessibilityRole="button" accessibilityLabel="Charger les données de démonstration"
              style={({ pressed }) => [styles.mockBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={[styles.mockBtnText, { color: colors.onPrimary || '#FFFFFF' }]}>Voir un exemple de journée</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={styles.telemetryHeader}>
            <View style={styles.playbackRow}>
              <Pressable
                onPress={() => { triggerLightHaptic(); if (typeof onTogglePlay === 'function') onTogglePlay(); }}
                accessible={true} accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Mettre en pause la lecture du parcours' : 'Lancer la lecture fluide du parcours'}
                testID="hero-path-play-btn"
                style={({ pressed }) => [styles.playShadow, { shadowColor: colors.primary, opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
              >
                <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.playBtn}>
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={20} color={colors.onPrimary || '#FFFFFF'} />
                </LinearGradient>
              </Pressable>

              <View style={styles.telemetryLeft}>
                <View style={styles.timeSpeedRow}>
                  <Text style={[styles.telemetryTime, { color: colors.text }]}>{currentTimeFormatted}</Text>
                  {onCycleSpeed && (
                    <Pressable
                      onPress={() => { triggerSelectionHaptic(); onCycleSpeed(); }}
                      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                      accessible={true} accessibilityRole="button" accessibilityLabel={`Vitesse de lecture ${playbackSpeed}x`}
                      style={[styles.speedBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator }]}
                    >
                      <Text style={[styles.speedBadgeText, { color: colors.text }]}>{playbackSpeed}x</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={[styles.telemetryPlace, { color: colors.textSecondary }]} numberOfLines={1}>
                  {currentLabel || 'Position enregistrée'}
                </Text>
              </View>
            </View>

            <View style={styles.telemetryRight}>
              <Text style={[styles.telemetryDistance, { color: colors.walk || colors.primary }]}>{cumulativeDistanceKm} km</Text>
              <Text style={[styles.telemetryStep, { color: colors.textSecondary }]}>{displayPercent}% du trajet</Text>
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
            <View pointerEvents="none" style={[styles.trackBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : colors.surfaceSecondary }]}>
              <LinearGradient
                colors={accentGradient}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={[styles.trackFill, { width: fillPercent }]}
              />
            </View>
            <View pointerEvents="none" style={[styles.thumb, { left: fillPercent, shadowColor: colors.walk || colors.primary }]} />
          </View>
        </>
      )}

      <View style={[styles.summaryGrid, { borderTopColor: colors.separator }]}>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Première</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>{firstActivityTime || '--:--'}</Text>
        </View>
        <View style={[styles.summaryCol, styles.summaryBorder, { borderColor: colors.separator }]}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Dernière</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>{lastActivityTime || '--:--'}</Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total</Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>{totalDistanceKm} km</Text>
        </View>
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, borderWidth: 1, overflow: 'hidden' },
  topSheen: { position: 'absolute', top: 0, left: 26, right: 26, height: 1, zIndex: 2 },
  grabberWrap: { alignItems: 'center', marginBottom: 8 },
  grabber: { width: 38, height: 4, borderRadius: 2 },
  emptyBox: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '600' },
  mockBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  mockBtnText: { fontSize: 13, fontWeight: '700' },
  telemetryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  playbackRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 },
  playShadow: { borderRadius: 24, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.45, shadowRadius: 12 },
  playBtn: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  telemetryLeft: { flex: 1 },
  timeSpeedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  telemetryTime: { ...typography.largeTitle, fontSize: 27, ...typography.tabular },
  speedBadge: { minHeight: 28, minWidth: 42, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  speedBadgeText: { fontSize: 12, fontWeight: '700', ...typography.tabular },
  telemetryPlace: { fontSize: 13, fontWeight: '500', marginTop: 1 },
  telemetryRight: { alignItems: 'flex-end' },
  telemetryDistance: { ...typography.metricValue, fontSize: 19 },
  telemetryStep: { fontSize: 12, ...typography.tabular, marginTop: 2 },
  scrubberHitArea: { height: 40, justifyContent: 'center', position: 'relative', marginHorizontal: 6 },
  trackBg: { height: 7, borderRadius: 4, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4 },
  thumb: { position: 'absolute', width: 22, height: 22, marginLeft: -11, borderRadius: 11, backgroundColor: '#FFFFFF', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 8 },
  summaryGrid: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 4 },
  summaryCol: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  summaryBorder: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  summaryLabel: { fontSize: 11, textAlign: 'center', marginBottom: 2 },
  summaryValue: { ...typography.metricValue, fontSize: 16 },
});
