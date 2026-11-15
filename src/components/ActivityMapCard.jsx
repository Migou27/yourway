import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '../context/ThemeContext';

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

        {allPoints.length > 1 && (
          <Polyline
            coordinates={allPoints}
            strokeColor={isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,122,255,0.22)'}
            strokeWidth={4}
          />
        )}

        {traversedPoints.length > 1 && (
          <Polyline
            coordinates={traversedPoints}
            strokeColor={colors.mapPolyline}
            strokeWidth={5}
          />
        )}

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
