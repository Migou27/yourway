import React, { useRef, useEffect, useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '../context/ThemeContext';
import { buildTrajectorySegments } from '../utils/deadReckoning';

const DEFAULT_DELTA = 0.018;

export default function ActivityMapCard({
  allPoints = [],
  traversedPoints = [],
  firstPoint,
  lastPoint,
  currentPosition,
  currentLocation,
  currentTimeFormatted,
  currentLabel,
}) {
  const { colors, isDark } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const mapRef = useRef(null);

  const center = currentPosition || lastPoint || firstPoint || currentLocation || {
    latitude: 48.8566,
    longitude: 2.3522,
  };

  const fullSegments = useMemo(() => buildTrajectorySegments(allPoints), [allPoints]);
  const activeSegments = useMemo(() => buildTrajectorySegments(traversedPoints), [traversedPoints]);

  useEffect(() => {
    if (!center || !mapRef.current) return;
    if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion(
        {
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        },
        120
      );
    } else if (typeof mapRef.current.animateCamera === 'function') {
      mapRef.current.animateCamera(
        {
          center: {
            latitude: center.latitude,
            longitude: center.longitude,
          },
        },
        { duration: 120 }
      );
    }
  }, [center?.latitude, center?.longitude]);

  const ghostSolidColor = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,122,255,0.20)';
  const ghostDashedColor = isDark ? 'rgba(255,159,10,0.35)' : 'rgba(255,149,0,0.35)';
  const activeDashedColor = isDark ? '#FF9F0A' : '#FF9500';

  return (
    <View style={[styles.mapContainer, { minHeight: Math.max(540, windowHeight - 75) }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        showsUserLocation={true}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        }}
      >
        {allPoints.length === 0 && currentLocation && (
          <Marker
            coordinate={currentLocation}
            title="Position actuelle"
            pinColor={colors.primary}
          />
        )}

        {fullSegments.map((seg, idx) => (
          <Polyline
            key={`full-seg-${idx}`}
            coordinates={seg.coordinates}
            strokeColor={seg.type === 'dashed' ? ghostDashedColor : ghostSolidColor}
            strokeWidth={seg.type === 'dashed' ? 3 : 4}
            lineDashPattern={seg.type === 'dashed' ? [6, 8] : undefined}
          />
        ))}

        {activeSegments.map((seg, idx) => (
          <Polyline
            key={`active-seg-${idx}`}
            coordinates={seg.coordinates}
            strokeColor={seg.type === 'dashed' ? activeDashedColor : colors.mapPolyline}
            strokeWidth={seg.type === 'dashed' ? 3.5 : 5}
            lineDashPattern={seg.type === 'dashed' ? [6, 8] : undefined}
          />
        ))}

        {firstPoint && (
          <Marker
            coordinate={firstPoint}
            title="Point de départ"
            pinColor={colors.success}
          />
        )}

        {lastPoint && (
          <Marker
            coordinate={lastPoint}
            title="Point d'arrivée"
            pinColor={colors.primary}
          />
        )}

        {currentPosition && (
          <Marker
            coordinate={currentPosition}
            title={`Position à ${currentTimeFormatted}`}
            description={currentLabel}
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
