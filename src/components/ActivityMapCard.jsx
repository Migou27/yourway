import React, { useRef, useEffect, useMemo, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/tokens';
import { buildTrajectorySegments } from '../utils/deadReckoning';
import { reportNativeMapLocation } from '../services/locationTask';
import { triggerSelectionHaptic } from '../utils/haptics';

const DEFAULT_DELTA = 0.015;

export default function ActivityMapCard({
  allPoints = [], traversedPoints = [], firstPoint, lastPoint, currentPosition, currentLocation,
  currentTimeFormatted, currentLabel, isFreeCamera = false, onEnterFreeMode, onRecenterCamera,
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const mapRef = useRef(null);
  const lastCamUpdateRef = useRef(0);

  const center = currentPosition || lastPoint || firstPoint || currentLocation || { latitude: 48.8566, longitude: 2.3522 };
  const fullSegments = useMemo(() => buildTrajectorySegments(allPoints), [allPoints]);
  const activeSegments = useMemo(() => buildTrajectorySegments(traversedPoints), [traversedPoints]);
  const onPrimary = colors.onPrimary || '#FFFFFF';

  const moveCameraToTarget = useCallback((target, force = false) => {
    if (!target || !mapRef.current) return;
    const now = Date.now();
    if (!force && now - lastCamUpdateRef.current < 65) return;
    lastCamUpdateRef.current = now;
    if (typeof mapRef.current.animateCamera === 'function') {
      mapRef.current.animateCamera({ center: { latitude: target.latitude, longitude: target.longitude } }, { duration: force ? 220 : 80 });
    } else if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion({ latitude: target.latitude, longitude: target.longitude, latitudeDelta: DEFAULT_DELTA, longitudeDelta: DEFAULT_DELTA }, force ? 220 : 80);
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

  const ghostSolidColor = colors.mapPolylineGhost || 'rgba(47,140,255,0.24)';
  const ghostDashedColor = colors.mapPolylineGhostDashed || 'rgba(47,140,255,0.16)';
  const activeDashedColor = colors.mapPolylineDashed || 'rgba(47,140,255,0.56)';
  const activeHaloColor = colors.mapPolylineHalo || 'rgba(47,140,255,0.32)';

  return (
    <View style={[styles.mapContainer, { minHeight: Math.max(540, windowHeight - 75) }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        showsUserLocation={true}
        showsCompass={false}
        onPanDrag={() => { if (!isFreeCamera && typeof onEnterFreeMode === 'function') onEnterFreeMode(); }}
        onUserLocationChange={(e) => { if (e?.nativeEvent?.coordinate) reportNativeMapLocation(e.nativeEvent.coordinate); }}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        initialRegion={{ latitude: center.latitude, longitude: center.longitude, latitudeDelta: DEFAULT_DELTA, longitudeDelta: DEFAULT_DELTA }}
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
          <React.Fragment key={`active-seg-${idx}`}>
            {seg.type !== 'dashed' && (
              <Polyline coordinates={seg.coordinates} strokeColor={activeHaloColor} strokeWidth={13} />
            )}
            <Polyline
              coordinates={seg.coordinates}
              strokeColor={seg.type === 'dashed' ? activeDashedColor : colors.mapPolyline}
              strokeWidth={seg.type === 'dashed' ? 2.5 : 4.5}
              lineDashPattern={seg.type === 'dashed' ? [3, 7] : undefined}
            />
          </React.Fragment>
        ))}

        {firstPoint && <Marker coordinate={firstPoint} title="Point de départ" pinColor={colors.walk || colors.success} />}
        {lastPoint && <Marker coordinate={lastPoint} title="Point d'arrivée" pinColor={colors.primary} />}

        {currentPosition && (
          <Marker
            coordinate={currentPosition}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            title={`Position à ${currentTimeFormatted}`}
            description={currentLabel}
          >
            <View style={[styles.puckGoldRing, { borderColor: colors.gold || '#F5B841', backgroundColor: 'rgba(46, 213, 152, 0.25)' }]}>
              <View style={[styles.puckEmerald, { backgroundColor: colors.walk || '#2ED598' }]}>
                <View style={styles.puckWhiteCore} />
              </View>
            </View>
          </Marker>
        )}
      </MapView>

      <View pointerEvents="box-none" style={[styles.gpsFloatingWrap, { bottom: Math.max(12, insets.bottom + 4) + 276 }]}>
        <Pressable
          onPress={handleRecenter}
          accessible={true} accessibilityRole="button"
          accessibilityLabel={isFreeCamera ? 'Mode libre actif. Appuyer pour recentrer sur le point actuel' : 'Mode suivi verrouillé sur le point actuel'}
          testID="activity-recenter-btn"
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
        >
          <BlurView
            intensity={85}
            tint={isDark ? 'dark' : 'light'}
            style={[
              styles.gpsBtn,
              {
                borderColor: isFreeCamera ? colors.primary : (colors.glassBorder || colors.separator),
                backgroundColor: isFreeCamera ? colors.primary : (colors.glassBg || colors.blurBg),
              },
            ]}
          >
            <Ionicons name={isFreeCamera ? 'locate' : 'navigate-outline'} size={17} color={isFreeCamera ? onPrimary : colors.text} />
            <Text style={[styles.gpsBtnText, { color: isFreeCamera ? onPrimary : colors.text }]}>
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
  puckGoldRing: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  puckEmerald: { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  puckWhiteCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF' },
  gpsFloatingWrap: { position: 'absolute', right: 14, zIndex: 15 },
  gpsBtn: {
    minHeight: 44, paddingHorizontal: 15, borderRadius: radius.pill, borderCurve: 'continuous',
    borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 7, overflow: 'hidden',
  },
  gpsBtnText: { fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
});
