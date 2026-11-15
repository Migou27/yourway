import React, { useRef, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '../context/ThemeContext';

const DEFAULT_DELTA = 0.018;

export default function ActivityMapCard({
  allPoints = [],
  traversedPoints = [],
  firstPoint,
  lastPoint,
  currentPosition,
  currentTimeFormatted,
  currentLabel,
}) {
  const { colors, isDark } = useTheme();
  const mapRef = useRef(null);

  const center = currentPosition || lastPoint || firstPoint || {
    latitude: 48.8606,
    longitude: 2.3376,
  };

  useEffect(() => {
    if (!currentPosition || !mapRef.current) return;
    if (typeof mapRef.current.animateCamera === 'function') {
      mapRef.current.animateCamera(
        {
          center: {
            latitude: currentPosition.latitude,
            longitude: currentPosition.longitude,
          },
        },
        { duration: 90 }
      );
    }
  }, [currentPosition?.latitude, currentPosition?.longitude]);

  return (
    <View
      style={styles.fullScreenContainer}
      accessible={true}
      accessibilityLabel="Carte plein écran du Mode Empreintes centrée sur le point actif"
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        }}
        region={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        }}
      >
        {allPoints.length > 1 && (
          <Polyline
            coordinates={allPoints}
            strokeColor={isDark ? 'rgba(255,255,255,0.24)' : 'rgba(0,122,255,0.22)'}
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
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={[styles.cursorHalo, { backgroundColor: colors.primaryLight }]}>
              <View style={[styles.cursorCore, { backgroundColor: colors.primary }]} />
            </View>
          </Marker>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreenContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  cursorHalo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  cursorCore: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
  },
});
