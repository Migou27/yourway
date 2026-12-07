import React, { useMemo } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Polyline, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import { useTheme } from '../context/ThemeContext';
import { typography, radius } from '../theme/tokens';
import { triggerLightHaptic } from '../utils/haptics';

function isValidCoord(pt) {
  return Boolean(
    pt && typeof pt.latitude === 'number' && typeof pt.longitude === 'number' &&
    !Number.isNaN(pt.latitude) && !Number.isNaN(pt.longitude) &&
    !(Math.abs(pt.latitude) < 0.001 && Math.abs(pt.longitude) < 0.001)
  );
}

function computeFitRegion(coords = []) {
  if (!coords.length) return { latitude: 48.8566, longitude: 2.3522, latitudeDelta: 0.08, longitudeDelta: 0.08 };
  let minLat = coords[0].latitude;
  let maxLat = coords[0].latitude;
  let minLng = coords[0].longitude;
  let maxLng = coords[0].longitude;
  for (const c of coords) {
    if (c.latitude < minLat) minLat = c.latitude;
    if (c.latitude > maxLat) maxLat = c.latitude;
    if (c.longitude < minLng) minLng = c.longitude;
    if (c.longitude > maxLng) maxLng = c.longitude;
  }
  const latSpan = Math.max(0.02, (maxLat - minLat) * 1.6);
  const lngSpan = Math.max(0.02, (maxLng - minLng) * 1.45);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: latSpan,
    longitudeDelta: lngSpan,
  };
}

export default function FavoriteRoutePreviewModal({ route, visible, onClose }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const pathCoords = useMemo(() => {
    if (!route) return [];
    const primary = Array.isArray(route.pathCoords) ? route.pathCoords.filter(isValidCoord) : [];
    if (primary.length >= 2) return primary;
    return Array.isArray(route.stations) ? route.stations.filter(isValidCoord) : [];
  }, [route]);

  const startCoord = useMemo(() => {
    const firstSt = Array.isArray(route?.stations) ? route.stations.find(isValidCoord) : null;
    return firstSt || pathCoords[0] || null;
  }, [route, pathCoords]);

  const endCoord = useMemo(() => {
    const validStations = Array.isArray(route?.stations) ? route.stations.filter(isValidCoord) : [];
    return validStations.length >= 2 ? validStations[validStations.length - 1] : pathCoords[pathCoords.length - 1] || null;
  }, [route, pathCoords]);

  const region = useMemo(() => computeFitRegion(pathCoords.length ? pathCoords : [startCoord, endCoord].filter(Boolean)), [pathCoords, startCoord, endCoord]);

  if (!route) return null;
  const lineColor = route.lineColor || colors.primary;
  const haloColor = `${lineColor}38`;

  return (
    <Modal visible={Boolean(visible)} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]} testID="favorite-route-preview-modal">
        <MapView
          key={route.id || route.lineName}
          style={styles.map}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          initialRegion={region}
        >
          {pathCoords.length >= 2 && (
            <>
              <Polyline coordinates={pathCoords} strokeColor={haloColor} strokeWidth={12} />
              <Polyline coordinates={pathCoords} strokeColor={lineColor} strokeWidth={4.5} />
            </>
          )}
          {startCoord && (
            <Marker coordinate={startCoord} title={route.fromStationName || 'Départ'} pinColor={colors.walk || colors.success} />
          )}
          {endCoord && (
            <Marker coordinate={endCoord} title={route.toStationName || 'Arrivée'} pinColor={colors.primary} />
          )}
        </MapView>

        <View pointerEvents="box-none" style={[styles.topOverlay, { top: Math.max(14, insets.top + 8) }]}>
          <LiquidGlassSurface glassEffectStyle="regular" style={styles.headerGlass}>
            <View style={[styles.badge, { backgroundColor: lineColor }]}>
              <Text style={styles.badgeText}>{route.lineCode || route.lineMode || 'TR'}</Text>
            </View>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {route.fromStationName} ↔ {route.toStationName}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                {route.lineName}
              </Text>
            </View>
            <Pressable
              onPress={() => { triggerLightHaptic(); onClose(); }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Fermer l'aperçu du trajet"
              testID="close-route-preview-btn"
              style={({ pressed }) => [styles.closeBtn, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }]}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </LiquidGlassSurface>
        </View>

        <View pointerEvents="box-none" style={[styles.bottomOverlay, { bottom: Math.max(18, insets.bottom + 12) }]}>
          <LiquidGlassSurface glassEffectStyle="regular" style={styles.summaryGlass}>
            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: colors.text }]}>{route.distanceKm || 0} km</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Distance ferrée</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.separator }]} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: colors.primary }]}>
                  {route.expectedDurationMin ? `~${route.expectedDurationMin} min` : 'Auto'}
                </Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Durée théorique</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.separator }]} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: colors.walk || colors.success }]}>{route.stationCount || 2}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Arrêts</Text>
              </View>
            </View>
            <Text style={[styles.hintText, { color: colors.textSecondary }]}>
              Tracé utilisé automatiquement pour compléter ce trajet, même sans signal GPS.
            </Text>
          </LiquidGlassSurface>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  topOverlay: { position: 'absolute', left: 14, right: 14, zIndex: 10 },
  headerGlass: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.xl, gap: 10 },
  badge: { minWidth: 42, height: 30, borderRadius: 9, borderCurve: 'continuous', paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  headerTextWrap: { flex: 1, minWidth: 0 },
  title: { ...typography.headline, fontSize: 15, lineHeight: 20 },
  subtitle: { fontSize: 12, marginTop: 1 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  bottomOverlay: { position: 'absolute', left: 14, right: 14, zIndex: 10 },
  summaryGlass: { padding: 14, borderRadius: radius.xl, gap: 10 },
  metricsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  metricItem: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  metricLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  divider: { width: StyleSheet.hairlineWidth, height: 30 },
  hintText: { fontSize: 12, textAlign: 'center', lineHeight: 16 },
});
