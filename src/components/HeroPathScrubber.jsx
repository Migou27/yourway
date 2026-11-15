import React, { useRef, useState } from 'react';
import { View, Text, Pressable, PanResponder, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic, triggerLightHaptic } from '../utils/haptics';

export const SPEED_OPTIONS = [1, 2, 4];

export default function HeroPathScrubber({
  progress,
  onSeek,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onCycleSpeed,
  onStepBack,
  onStepForward,
  firstActivityTime,
  lastActivityTime,
  currentTimeFormatted,
  cumulativeDistanceKm,
  totalDistanceKm,
  pointCount,
  currentIndex,
}) {
  const { colors } = useTheme();
  const [trackWidth, setTrackWidth] = useState(280);
  const lastHapticIdx = useRef(currentIndex);

  const updateProgressFromTouch = (locationX) => {
    if (trackWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / trackWidth));
    const approxIdx = Math.round(ratio * Math.max(1, pointCount - 1));
    if (approxIdx !== lastHapticIdx.current) {
      lastHapticIdx.current = approxIdx;
      triggerSelectionHaptic();
    }
    onSeek(ratio);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => updateProgressFromTouch(evt.nativeEvent.locationX),
      onPanResponderMove: (evt) => updateProgressFromTouch(evt.nativeEvent.locationX),
    })
  ).current;

  const fillPercent = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <View style={styles.telemetryHeader}>
        <View>
          <Text style={[styles.telemetryLabel, { color: colors.textSecondary }]}>
            CURSEUR HORAIRE (MODE EMPREINTES)
          </Text>
          <Text style={[styles.telemetryTime, { color: colors.text }]}>{currentTimeFormatted}</Text>
        </View>
        <View style={styles.telemetryRight}>
          <Text style={[styles.telemetryDistance, { color: colors.primary }]}>
            {cumulativeDistanceKm} / {totalDistanceKm} km
          </Text>
          <Text style={[styles.telemetryStep, { color: colors.textSecondary }]}>
            Point {Math.min(pointCount, currentIndex + 1)} sur {pointCount}
          </Text>
        </View>
      </View>

      <View
        style={styles.scrubberHitArea}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width || 280)}
        {...panResponder.panHandlers}
        accessible={true}
        accessibilityRole="adjustable"
        accessibilityLabel={`Barre de défilement temporel à ${currentTimeFormatted}`}
        testID="hero-path-scrubber"
      >
        <View style={[styles.trackBg, { backgroundColor: colors.surfaceSecondary }]}>
          <View style={[styles.trackFill, { width: fillPercent, backgroundColor: colors.primary }]} />
        </View>
        <View
          style={[
            styles.thumb,
            { left: fillPercent, backgroundColor: '#FFFFFF', borderColor: colors.primary },
          ]}
        />
      </View>

      <View style={styles.boundsRow}>
        <Text style={[styles.boundText, { color: colors.textSecondary }]}>
          1re : {firstActivityTime || '--:--'}
        </Text>
        <Text style={[styles.boundHint, { color: colors.textMuted }]}>Glisser avant / arrière</Text>
        <Text style={[styles.boundText, { color: colors.textSecondary }]}>
          Dernière : {lastActivityTime || '--:--'}
        </Text>
      </View>

      <View style={styles.controlsRow}>
        <Pressable
          onPress={() => { triggerSelectionHaptic(); onStepBack(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Reculer au point précédent"
          testID="replay-step-back"
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
          ]}
        >
          <Ionicons name="play-back" size={18} color={colors.text} />
        </Pressable>

        <Pressable
          onPress={() => { triggerLightHaptic(); onTogglePlay(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Mettre en pause la lecture' : 'Lancer la lecture automatique du tracé'}
          testID="replay-play-pause"
          style={({ pressed }) => [
            styles.playBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
          ]}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={20} color="#FFFFFF" />
          <Text style={styles.playBtnText}>{isPlaying ? 'Pause' : 'Lecture auto'}</Text>
        </Pressable>

        <Pressable
          onPress={() => { triggerSelectionHaptic(); onStepForward(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Avancer au point suivant"
          testID="replay-step-forward"
          style={({ pressed }) => [
            styles.iconBtn,
            { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
          ]}
        >
          <Ionicons name="play-forward" size={18} color={colors.text} />
        </Pressable>

        <Pressable
          onPress={() => { triggerSelectionHaptic(); onCycleSpeed(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`Vitesse de lecture ${playbackSpeed}x`}
          testID="replay-speed-btn"
          style={({ pressed }) => [styles.speedBtn, { backgroundColor: colors.primaryLight, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.speedText, { color: colors.primary }]}>{playbackSpeed}x</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderCurve: 'continuous', padding: 16, borderWidth: StyleSheet.hairlineWidth, marginBottom: 14 },
  telemetryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 },
  telemetryLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  telemetryTime: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5, marginTop: 2 },
  telemetryRight: { alignItems: 'flex-end' },
  telemetryDistance: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  telemetryStep: { fontSize: 12, fontVariant: ['tabular-nums'], marginTop: 2 },
  scrubberHitArea: { height: 36, justifyContent: 'center', position: 'relative' },
  trackBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 4 },
  thumb: { position: 'absolute', width: 24, height: 24, marginLeft: -12, borderRadius: 12, borderWidth: 3 },
  boundsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, marginBottom: 14 },
  boundText: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  boundHint: { fontSize: 11 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { minHeight: 44, minWidth: 44, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  playBtn: { flex: 1, minHeight: 44, borderRadius: 12, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  playBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  speedBtn: { minHeight: 44, minWidth: 48, paddingHorizontal: 10, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  speedText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
