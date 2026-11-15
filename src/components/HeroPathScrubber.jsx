import React, { useRef } from 'react';
import { View, Text, Pressable, PanResponder, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

export default function HeroPathScrubber({
  progress,
  onSeek,
  firstActivityTime,
  lastActivityTime,
  currentTimeFormatted,
  currentLabel,
  cumulativeDistanceKm,
  totalDistanceKm,
  pointCount,
  currentIndex,
  onLoadMockData,
}) {
  const { colors, isDark } = useTheme();
  const trackWidthRef = useRef(280);
  const grantStartXRef = useRef(0);
  const onSeekRef = useRef(onSeek);
  const pointCountRef = useRef(pointCount);
  const lastHapticIdxRef = useRef(currentIndex);

  onSeekRef.current = onSeek;
  pointCountRef.current = pointCount;

  const commitTouchX = (x) => {
    const width = Math.max(1, trackWidthRef.current);
    const clampedRatio = Math.max(0, Math.min(1, x / width));
    const approxIdx = Math.round(clampedRatio * Math.max(1, (pointCountRef.current || 1) - 1));
    if (approxIdx !== lastHapticIdxRef.current) {
      lastHapticIdxRef.current = approxIdx;
      triggerSelectionHaptic();
    }
    if (typeof onSeekRef.current === 'function') {
      onSeekRef.current(clampedRatio);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        const startX = evt.nativeEvent.locationX || 0;
        grantStartXRef.current = startX;
        commitTouchX(startX);
      },
      onPanResponderMove: (_evt, gestureState) => {
        commitTouchX(grantStartXRef.current + gestureState.dx);
      },
    })
  ).current;

  const safeProgress = Math.max(0, Math.min(1, Number(progress) || 0));
  const fillPercent = `${Math.round(safeProgress * 100)}%`;

  return (
    <BlurView
      intensity={85}
      tint={isDark ? 'dark' : 'light'}
      style={[
        styles.sheet,
        {
          borderColor: colors.separator,
          backgroundColor: isDark ? 'rgba(28,28,30,0.78)' : 'rgba(255,255,255,0.84)',
        },
      ]}
    >
      <View style={styles.grabberWrap}>
        <View style={[styles.grabber, { backgroundColor: colors.separator }]} />
      </View>

      {pointCount === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Aucun tracé sur cette période
          </Text>
          {onLoadMockData && (
            <Pressable
              onPress={() => { triggerSuccessHaptic(); onLoadMockData(); }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Charger les données de démonstration"
              style={({ pressed }) => [styles.mockBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={styles.mockBtnText}>Charger la Mock Data (Démo)</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={styles.telemetryHeader}>
            <View style={styles.telemetryLeft}>
              <Text style={[styles.telemetryTime, { color: colors.text }]}>{currentTimeFormatted}</Text>
              <Text style={[styles.telemetryPlace, { color: colors.textSecondary }]} numberOfLines={1}>
                {currentLabel || 'Position enregistrée'}
              </Text>
            </View>
            <View style={styles.telemetryRight}>
              <Text style={[styles.telemetryDistance, { color: colors.primary }]}>{cumulativeDistanceKm} km</Text>
              <Text style={[styles.telemetryStep, { color: colors.textSecondary }]}>
                Pt {Math.min(pointCount, currentIndex + 1)}/{pointCount}
              </Text>
            </View>
          </View>

          <View
            style={styles.scrubberHitArea}
            onLayout={(e) => {
              const measured = e.nativeEvent.layout.width;
              if (measured > 0) trackWidthRef.current = measured;
            }}
            {...panResponder.panHandlers}
            accessible={true}
            accessibilityRole="adjustable"
            accessibilityLabel={`Barre de défilement temporel à ${currentTimeFormatted}`}
            testID="hero-path-scrubber"
          >
            <View pointerEvents="none" style={[styles.trackBg, { backgroundColor: colors.surfaceSecondary }]}>
              <View pointerEvents="none" style={[styles.trackFill, { width: fillPercent, backgroundColor: colors.primary }]} />
            </View>
            <View
              pointerEvents="none"
              style={[styles.thumb, { left: fillPercent, backgroundColor: '#FFFFFF', borderColor: colors.primary }]}
            />
          </View>
        </>
      )}

      <View style={[styles.summaryGrid, { borderTopColor: colors.separator }]}>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Première activité</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>{firstActivityTime || '--:--'}</Text>
        </View>
        <View style={[styles.summaryCol, styles.summaryBorder, { borderColor: colors.separator }]}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Dernière activité</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>{lastActivityTime || '--:--'}</Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Distance totale parcourue</Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>{totalDistanceKm} km</Text>
        </View>
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  sheet: { borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  grabberWrap: { alignItems: 'center', marginBottom: 6 },
  grabber: { width: 36, height: 4, borderRadius: 2 },
  emptyBox: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '600' },
  mockBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  mockBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  telemetryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  telemetryLeft: { flex: 1, paddingRight: 10 },
  telemetryTime: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  telemetryPlace: { fontSize: 13, fontWeight: '500', marginTop: 1 },
  telemetryRight: { alignItems: 'flex-end' },
  telemetryDistance: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  telemetryStep: { fontSize: 12, fontVariant: ['tabular-nums'], marginTop: 2 },
  scrubberHitArea: { height: 44, justifyContent: 'center', position: 'relative', marginHorizontal: 6 },
  trackBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4 },
  thumb: { position: 'absolute', width: 26, height: 26, marginLeft: -13, borderRadius: 13, borderWidth: 3 },
  summaryGrid: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 4 },
  summaryCol: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  summaryBorder: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  summaryLabel: { fontSize: 11, textAlign: 'center', marginBottom: 2 },
  summaryValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
