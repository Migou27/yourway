import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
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
  const haloColor = colors.mapPolylineHalo || 'rgba(47, 140, 255, 0.30)';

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
    <View style={[styles.shadowWrap, { shadowOpacity: isDark ? 0.38 : 0.12 }]}>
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
            <Marker coordinate={centerTarget} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="Position actuelle" description={scheduleText}>
              <View style={[styles.liveHalo, { backgroundColor: `${statusColor}44` }]}>
                <View style={[styles.liveRing, { backgroundColor: statusColor }]}>
                  <View style={styles.liveCore} />
                </View>
              </View>
            </Marker>

            {segments.map((seg, idx) => (
              <React.Fragment key={`mini-seg-${idx}`}>
                {seg.type !== 'dashed' && (
                  <Polyline coordinates={seg.coordinates} strokeColor={haloColor} strokeWidth={11} />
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

          <LiquidGlassSurface glassEffectStyle="regular" style={styles.floatingPill}>
            <View style={[styles.statusDot, { backgroundColor: statusColor, shadowColor: statusColor }]} />
            <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
              {statusLabel} · {scheduleText}
            </Text>
          </LiquidGlassSurface>

          <Pressable
            onPress={() => { triggerSelectionHaptic(); onOpenReplay(); }}
            accessible={true} accessibilityRole="button"
            accessibilityLabel="Ouvrir le Mode Empreintes en plein écran"
            testID="home-open-replay-btn"
            style={({ pressed }) => [styles.replayOverlayWrap, { opacity: pressed ? 0.85 : 1 }]}
          >
            <LiquidGlassSurface isInteractive={true} glassEffectStyle="regular" style={styles.replayFooterBlur}>
              <View style={styles.replayLeft}>
                <Ionicons name="footsteps" size={18} color={colors.primary} />
                <Text style={[styles.replayTitle, { color: colors.text }]}>Revoir ma journée sur la carte</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.textSecondary} />
            </LiquidGlassSurface>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: { borderRadius: radius.xl, shadowColor: '#000000', shadowOffset: { width: 0, height: 12 }, shadowRadius: 22 },
  cardContainer: { borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden' },
  mapWrapper: { height: 292, width: '100%', position: 'relative' },
  map: { flex: 1 },
  liveHalo: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  liveRing: { width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  liveCore: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  floatingPill: {
    position: 'absolute', top: spacing.md, left: spacing.md, maxWidth: '88%',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 6 },
  pillText: { fontSize: 13, fontWeight: '600', ...typography.tabular },
  replayOverlayWrap: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  replayFooterBlur: {
    minHeight: 50, paddingHorizontal: spacing.lg, borderRadius: radius.pill,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  replayLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  replayTitle: { ...typography.headline, fontSize: 15 },
});
