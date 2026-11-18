import React, { useRef, useEffect, useMemo, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { buildTrajectorySegments } from '../utils/deadReckoning';
import { reportNativeMapLocation } from '../services/locationTask';
import { triggerSelectionHaptic } from '../utils/haptics';

const DEFAULT_DELTA = 0.015;

export default function ActivityMapCard({
  allPoints = [],
  traversedPoints = [],
  firstPoint,
  lastPoint,
  currentPosition,
  currentLocation,
  currentTimeFormatted,
  currentLabel,
  isFreeCamera = false,
  onEnterFreeMode,
  onRecenterCamera,
}) {
  const { colors, isDark } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const mapRef = useRef(null);
  const lastCamUpdateRef = useRef(0);

  const center = currentPosition || lastPoint || firstPoint || currentLocation || {
    latitude: 48.8566,
    longitude: 2.3522,
  };

  const fullSegments = useMemo(() => buildTrajectorySegments(allPoints), [allPoints]);
  const activeSegments = useMemo(() => buildTrajectorySegments(traversedPoints), [traversedPoints]);

  const moveCameraToTarget = useCallback((target, force = false) => {
    if (!target || !mapRef.current) return;
    const now = Date.now();
    if (!force && now - lastCamUpdateRef.current < 65) return;
    lastCamUpdateRef.current = now;

    if (typeof mapRef.current.animateCamera === 'function') {
      mapRef.current.animateCamera(
        { center: { latitude: target.latitude, longitude: target.longitude } },
        { duration: force ? 220 : 80 }
      );
    } else if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion(
        {
          latitude: target.latitude,
          longitude: target.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        },
        force ? 220 : 80
      );
    }
  }, []);

  useEffect(() => {
    if (isFreeCamera || !center) return;
    moveCameraToTarget(center, false);
  }, [center?.latitude, center?.longitude, isFreeCamera, moveCameraToTarget]);

  const handleRecenter = () => {
    triggerSelectionHaptic();
    if (typeof onRecenterCamera === 'function') onRecenterCamera();
    moveCameraToTarget(center, true);
  };

  const ghostSolidColor = colors.mapPolylineGhost || (isDark ? 'rgba(10,132,255,0.24)' : 'rgba(0,122,255,0.20)');
  const ghostDashedColor = colors.mapPolylineGhostDashed || (isDark ? 'rgba(10,132,255,0.16)' : 'rgba(0,122,255,0.15)');
  const activeDashedColor = colors.mapPolylineDashed || (isDark ? 'rgba(10,132,255,0.55)' : 'rgba(0,122,255,0.52)');

  return (
    <View style={[styles.mapContainer, { minHeight: Math.max(540, windowHeight - 75) }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        showsUserLocation={true}
        showsCompass={false}
        onPanDrag={() => {
          if (!isFreeCamera && typeof onEnterFreeMode === 'function') onEnterFreeMode();
        }}
        onUserLocationChange={(e) => {
          if (e?.nativeEvent?.coordinate) reportNativeMapLocation(e.nativeEvent.coordinate);
        }}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        }}
      >
        {allPoints.length === 0 && currentLocation && (
          <Marker coordinate={currentLocation} title="Position actuelle" pinColor={colors.primary} />
        )}

        {fullSegments.map((seg, idx) => (
          <Polyline
            key={`full-seg-${idx}`}
            coordinates={seg.coordinates}
            strokeColor={seg.type === 'dashed' ? ghostDashedColor : ghostSolidColor}
            strokeWidth={seg.type === 'dashed' ? 2 : 3.5}
            lineDashPattern={seg.type === 'dashed' ? [3, 7] : undefined}
          />
        ))}

        {activeSegments.map((seg, idx) => (
          <Polyline
            key={`active-seg-${idx}`}
            coordinates={seg.coordinates}
            strokeColor={seg.type === 'dashed' ? activeDashedColor : colors.mapPolyline}
            strokeWidth={seg.type === 'dashed' ? 2.5 : 4.5}
            lineDashPattern={seg.type === 'dashed' ? [3, 7] : undefined}
          />
        ))}

        {firstPoint && (
          <Marker coordinate={firstPoint} title="Point de départ" pinColor={colors.success} />
        )}

        {lastPoint && (
          <Marker coordinate={lastPoint} title="Point d'arrivée" pinColor={colors.primary} />
        )}

        {currentPosition && (
          <Marker
            coordinate={currentPosition}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            title={`Position à ${currentTimeFormatted}`}
            description={currentLabel}
          >
            <View style={[styles.puckHalo, { backgroundColor: colors.primaryLight }]}>
              <View style={[styles.puckCore, { backgroundColor: colors.primary }]} />
            </View>
          </Marker>
        )}
      </MapView>

      <View pointerEvents="box-none" style={styles.gpsFloatingWrap}>
        <Pressable
          onPress={handleRecenter}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={
            isFreeCamera
              ? 'Mode libre actif. Appuyer pour recentrer sur le point actuel et verrouiller le suivi'
              : 'Mode suivi verrouillé sur le point actuel'
          }
          testID="activity-recenter-btn"
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
        >
          <BlurView
            intensity={85}
            tint={isDark ? 'dark' : 'light'}
            style={[
              styles.gpsBtn,
              {
                borderColor: isFreeCamera ? colors.primary : colors.separator,
                backgroundColor: isFreeCamera
                  ? colors.primary
                  : isDark
                  ? 'rgba(28,28,30,0.82)'
                  : 'rgba(255,255,255,0.88)',
              },
            ]}
          >
            <Ionicons
              name={isFreeCamera ? 'locate' : 'navigate'}
              size={17}
              color={isFreeCamera ? '#FFFFFF' : colors.primary}
            />
            <Text style={[styles.gpsBtnText, { color: isFreeCamera ? '#FFFFFF' : colors.text }]}>
              {isFreeCamera ? 'Recentrer' : 'Suivi fixe'}
            </Text>
          </BlurView>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: { flex: 1, width: '100%', height: '100%', position: 'relative' },
  map: { flex: 1, width: '100%', height: '100%' },
  puckHalo: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  puckCore: { width: 14, height: 14, borderRadius: 7, borderWidth: 2.5, borderColor: '#FFFFFF' },
  gpsFloatingWrap: { position: 'absolute', right: 14, bottom: 205, zIndex: 15 },
  gpsBtn: {
    minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderCurve: 'continuous',
    borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden',
  },
  gpsBtnText: { fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
});
