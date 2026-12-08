import React, { useRef, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/tokens';
import { computeBoundingRegion } from '../utils/mapCameraMath';
import { useHeroCamera } from '../hooks/useHeroCamera';
import { triggerSelectionHaptic } from '../utils/haptics';

const DEFAULT_DELTA = 0.014;
const POLY_THROTTLE_MS = 50;

const GhostTrackLayer = React.memo(function GhostTrackLayer({ segments, solidColor, dashedColor }) {
  return segments.map((seg, idx) => (
    <Polyline
      key={`ghost-${idx}`} coordinates={seg.simplified || seg.coordinates}
      strokeColor={seg.type === 'dashed' ? dashedColor : solidColor}
      strokeWidth={seg.type === 'dashed' ? 2 : 3} lineDashPattern={seg.type === 'dashed' ? [4, 7] : undefined}
    />
  ));
});

export default function ActivityMapCard({
  allPoints = [], precomputedSegments = [], activeSegments = [], firstPoint, lastPoint,
  currentPosition, currentLocation, currentTimeFormatted, currentLabel,
  speedKmh = 0, transportMode = 'walk', targetAltitude = null, isPlaying = false,
  cameraMode = 'overview', onChangeCameraMode, fitSignal = 0,
  flyInRequest = null, onFlyInComplete,
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const mapRef = useRef(null);
  const lastPolyTsRef = useRef(0);
  const [renderedActive, setRenderedActive] = useState(activeSegments);

  const boundingRegion = useMemo(() => computeBoundingRegion(allPoints), [allPoints]);
  const fallbackCenter = currentPosition || lastPoint || firstPoint || currentLocation || { latitude: 48.8566, longitude: 2.3522 };
  const initialRegion = useMemo(() => (
    boundingRegion
      ? { latitude: boundingRegion.latitude, longitude: boundingRegion.longitude, latitudeDelta: boundingRegion.latitudeDelta, longitudeDelta: boundingRegion.longitudeDelta }
      : { latitude: fallbackCenter.latitude, longitude: fallbackCenter.longitude, latitudeDelta: DEFAULT_DELTA, longitudeDelta: DEFAULT_DELTA }
  ), [boundingRegion, fallbackCenter.latitude, fallbackCenter.longitude]);

  useEffect(() => {
    const now = Date.now();
    if (!isPlaying || now - lastPolyTsRef.current >= POLY_THROTTLE_MS || activeSegments.length === 0) {
      lastPolyTsRef.current = now;
      setRenderedActive(activeSegments);
    }
  }, [activeSegments, isPlaying]);

  const { fitOverview, recenterNow } = useHeroCamera({
    mapRef, boundingRegion, initialRegion, insets,
    currentPosition, speedKmh, transportMode, targetAltitude,
    isPlaying, cameraMode, fitSignal, flyInRequest, onFlyInComplete,
  });

  const onPrimary = colors.onPrimary || '#FFFFFF';
  const walkStroke = colors.walk || '#2ED598';
  const walkHalo = isDark ? 'rgba(46, 213, 152, 0.24)' : 'rgba(14, 124, 91, 0.20)';
  const transitStroke = colors.mapPolyline || '#2F8CFF';
  const transitHalo = colors.mapPolylineHalo || 'rgba(47, 140, 255, 0.28)';
  const isTransitNow = transportMode === 'transit' || transportMode === 'vehicle';
  const controlsBottom = Math.max(12, insets.bottom + 4) + 186;

  return (
    <View style={[styles.mapContainer, { minHeight: Math.max(540, windowHeight - 75) }]}>
      <MapView
        ref={mapRef} style={styles.map} showsUserLocation={true} showsCompass={false}
        showsBuildings={false} showsIndoors={false} showsTraffic={false} showsPointsOfInterest={!isPlaying} rotateEnabled={false}
        onPanDrag={() => { if (cameraMode !== 'free') onChangeCameraMode?.('free'); }}
        onRegionChangeComplete={(_reg, details) => { if (details?.isGesture && cameraMode !== 'free') onChangeCameraMode?.('free'); }}
        userInterfaceStyle={isDark ? 'dark' : 'light'} initialRegion={initialRegion}
      >
        {allPoints.length === 0 && currentLocation && <Marker coordinate={currentLocation} title="Position actuelle" pinColor={colors.primary} />}

        <GhostTrackLayer segments={precomputedSegments} solidColor={colors.mapPolylineGhost || 'rgba(47,140,255,0.22)'} dashedColor={colors.mapPolylineGhostDashed || 'rgba(47,140,255,0.14)'} />

        {renderedActive.map((seg, idx) => {
          const isWalk = seg.type === 'walk';
          const isDashed = seg.type === 'dashed';
          return (
            <React.Fragment key={`active-${idx}`}>
              {!isDashed && <Polyline coordinates={seg.coordinates} strokeColor={isWalk ? walkHalo : transitHalo} strokeWidth={11} />}
              <Polyline
                coordinates={seg.coordinates}
                strokeColor={isDashed ? (colors.mapPolylineDashed || 'rgba(47,140,255,0.56)') : isWalk ? walkStroke : transitStroke}
                strokeWidth={isDashed ? 2.5 : 4.5} lineDashPattern={isDashed ? [4, 7] : undefined}
              />
            </React.Fragment>
          );
        })}

        {firstPoint && <Marker coordinate={firstPoint} title="Départ" pinColor={walkStroke} />}
        {lastPoint && <Marker coordinate={lastPoint} title="Arrivée" pinColor={colors.primary} />}

        {currentPosition && (
          <Marker coordinate={currentPosition} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={`Position à ${currentTimeFormatted}`} description={currentLabel}>
            <View style={[styles.puckRing, { borderColor: isTransitNow ? transitStroke : walkStroke, backgroundColor: isTransitNow ? transitHalo : walkHalo }]}>
              <View style={[styles.puckCore, { backgroundColor: isTransitNow ? transitStroke : walkStroke }]}>
                <View style={styles.puckDot} />
              </View>
            </View>
          </Marker>
        )}
      </MapView>

      <View pointerEvents="box-none" style={[styles.controlsWrap, { bottom: controlsBottom }]}>
        {allPoints.length > 1 && (
          <Pressable
            onPress={() => { triggerSelectionHaptic(); onChangeCameraMode?.('overview'); fitOverview(true); }}
            accessible={true} accessibilityRole="button" accessibilityLabel="Afficher la vue globale du parcours" testID="activity-overview-btn"
            style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
          >
            <LiquidGlassSurface isInteractive={true} glassEffectStyle="regular" tintColor={cameraMode === 'overview' ? colors.primary : undefined} style={styles.iconPill}>
              <Ionicons name="scan-outline" size={18} color={cameraMode === 'overview' ? onPrimary : colors.text} />
            </LiquidGlassSurface>
          </Pressable>
        )}
        <Pressable
          onPress={() => { triggerSelectionHaptic(); onChangeCameraMode?.('follow'); recenterNow(); }}
          accessible={true} accessibilityRole="button"
          accessibilityLabel={cameraMode === 'free' ? 'Recentrer et activer le suivi auto' : 'Suivi caméra adaptatif'} testID="activity-recenter-btn"
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
        >
          <LiquidGlassSurface isInteractive={true} glassEffectStyle="regular" tintColor={cameraMode === 'follow' ? colors.primary : undefined} style={styles.gpsBtn}>
            <Ionicons name={cameraMode === 'follow' ? 'navigate' : 'locate'} size={16} color={cameraMode === 'follow' ? onPrimary : colors.text} />
            <Text style={[styles.gpsBtnText, { color: cameraMode === 'follow' ? onPrimary : colors.text }]}>
              {cameraMode === 'follow' ? 'Auto' : 'Suivre'}
            </Text>
          </LiquidGlassSurface>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: { flex: 1, width: '100%', height: '100%', position: 'relative' },
  map: { flex: 1, width: '100%', height: '100%' },
  puckRing: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  puckCore: { width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  puckDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  controlsWrap: { position: 'absolute', right: 12, zIndex: 15, flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconPill: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  gpsBtn: { minHeight: 44, paddingHorizontal: 13, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6 },
  gpsBtnText: { fontSize: 12, fontWeight: '700', letterSpacing: -0.2 },
});
