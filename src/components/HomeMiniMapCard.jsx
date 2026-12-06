import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { spacing, radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';
import { buildTrajectorySegments } from '../utils/deadReckoning';
import { reportNativeMapLocation } from '../services/locationTask';

export default function HomeMiniMapCard({
  currentLocation,
  points = [],
  exclusionZones = [],
  statusLabel,
  statusColor,
  scheduleText,
  onOpenReplay,
}) {
  const { colors, isDark } = useTheme();
  const mapRef = useRef(null);
  const lastPoint = points.length > 0 ? points[points.length - 1] : null;
  const centerTarget = lastPoint || currentLocation;
  const segments = useMemo(() => buildTrajectorySegments(points), [points]);
  const dashedColor = colors.mapPolylineDashed || colors.mapPolyline;
  const haloColor = colors.mapPolylineHalo || 'rgba(0, 87, 217, 0.22)';

  useEffect(() => {
    if (!centerTarget || !mapRef.current) return;
    if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion(
        { latitude: centerTarget.latitude, longitude: centerTarget.longitude, latitudeDelta: 0.025, longitudeDelta: 0.025 },
        200
      );
    }
  }, [centerTarget?.latitude, centerTarget?.longitude]);

  return (
    <View
      style={[styles.cardContainer, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}
      accessible={true}
      accessibilityLabel="Mini-carte du tracé d’aujourd’hui"
    >
      <View style={styles.mapWrapper}>
        <MapView
          ref={mapRef}
          style={styles.map}
          showsUserLocation={true}
          onUserLocationChange={(e) => {
            if (e?.nativeEvent?.coordinate) reportNativeMapLocation(e.nativeEvent.coordinate);
          }}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          initialRegion={{
            latitude: centerTarget.latitude,
            longitude: centerTarget.longitude,
            latitudeDelta: 0.025,
            longitudeDelta: 0.025,
          }}
        >
          <Marker coordinate={centerTarget} title="Position actuelle" description={scheduleText} pinColor={colors.primary} />
          {segments.map((seg, idx) => (
            <React.Fragment key={`mini-seg-${idx}`}>
              {seg.type !== 'dashed' && (
                <Polyline coordinates={seg.coordinates} strokeColor={haloColor} strokeWidth={9} />
              )}
              <Polyline
                coordinates={seg.coordinates}
                strokeColor={seg.type === 'dashed' ? dashedColor : colors.mapPolyline}
                strokeWidth={seg.type === 'dashed' ? 2.5 : 4}
                lineDashPattern={seg.type === 'dashed' ? [3, 7] : undefined}
              />
            </React.Fragment>
          ))}
          {exclusionZones
            .filter((z) => z.enabled !== false)
            .map((zone) => (
              <Circle
                key={zone.id}
                center={{ latitude: zone.latitude, longitude: zone.longitude }}
                radius={zone.radius}
                fillColor={colors.exclusionFill}
                strokeColor={colors.exclusionStroke}
                strokeWidth={2}
              />
            ))}
        </MapView>

        <BlurView
          intensity={80}
          tint={isDark ? 'dark' : 'light'}
          style={[styles.floatingPill, { backgroundColor: colors.glassBg || colors.blurBg, borderColor: colors.glassBorder || colors.separator }]}
        >
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
            {statusLabel} · {scheduleText}
          </Text>
        </BlurView>
      </View>

      <Pressable
        onPress={() => { triggerSelectionHaptic(); onOpenReplay(); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel="Ouvrir le Mode Empreintes en plein écran"
        testID="home-open-replay-btn"
        style={({ pressed }) => [
          styles.replayFooterBtn,
          { backgroundColor: pressed ? colors.surfaceSecondary : colors.card, borderTopColor: colors.separator },
        ]}
      >
        <View style={styles.replayLeft}>
          <View style={[styles.replayIconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="footsteps-outline" size={17} color={colors.primary} />
          </View>
          <Text style={[styles.replayTitle, { color: colors.text }]}>Revoir ma journée sur la carte</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: { borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden' },
  mapWrapper: { height: 248, width: '100%', position: 'relative' },
  map: { flex: 1 },
  floatingPill: {
    position: 'absolute', top: spacing.md, left: spacing.md, right: spacing.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill,
    borderCurve: 'continuous', borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, overflow: 'hidden',
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 13, fontWeight: '600', ...typography.tabular, flex: 1 },
  replayFooterBtn: {
    minHeight: 52, paddingHorizontal: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  replayLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  replayIconBox: { width: 32, height: 32, borderRadius: radius.sm, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  replayTitle: { fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
});
