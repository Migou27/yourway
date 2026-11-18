import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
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
  const dashedColor = colors.mapPolylineDashed || (isDark ? 'rgba(10,132,255,0.55)' : 'rgba(0,122,255,0.52)');

  useEffect(() => {
    if (!centerTarget || !mapRef.current) return;
    if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion(
        {
          latitude: centerTarget.latitude,
          longitude: centerTarget.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        },
        200
      );
    }
  }, [centerTarget?.latitude, centerTarget?.longitude]);

  return (
    <View
      style={[styles.cardContainer, { backgroundColor: colors.card, borderColor: colors.separator }]}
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
          <Marker coordinate={centerTarget} title="Position actuelle" description={scheduleText} />
          {segments.map((seg, idx) => (
            <Polyline
              key={`mini-seg-${idx}`}
              coordinates={seg.coordinates}
              strokeColor={seg.type === 'dashed' ? dashedColor : colors.mapPolyline}
              strokeWidth={seg.type === 'dashed' ? 2.5 : 4}
              lineDashPattern={seg.type === 'dashed' ? [3, 7] : undefined}
            />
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
          intensity={75}
          tint={isDark ? 'dark' : 'light'}
          style={[styles.floatingPill, { borderColor: colors.separator }]}
        >
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.pillText, { color: colors.text }]} numberOfLines={1}>
            {statusLabel} · {scheduleText}
          </Text>
        </BlurView>
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onOpenReplay();
        }}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel="Ouvrir le Mode Empreintes en plein écran"
        testID="home-open-replay-btn"
        style={({ pressed }) => [
          styles.replayFooterBtn,
          { backgroundColor: colors.card, borderTopColor: colors.separator, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <View style={styles.replayLeft}>
          <View style={[styles.replayIconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="footsteps-outline" size={17} color={colors.primary} />
          </View>
          <Text style={[styles.replayTitle, { color: colors.text }]}>
            Ouvrir le Mode Empreintes
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  mapWrapper: { height: 250, width: '100%', position: 'relative' },
  map: { flex: 1 },
  floatingPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], flex: 1 },
  replayFooterBtn: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replayLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  replayIconBox: { width: 32, height: 32, borderRadius: 9, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  replayTitle: { fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
});
