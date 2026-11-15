import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export default function ActivityMapCard({
  allPoints = [],
  traversedPoints = [],
  firstPoint,
  lastPoint,
  currentPosition,
  currentTimeFormatted,
  currentLabel,
  isPlaying,
}) {
  const { colors, isDark } = useTheme();
  const center = currentPosition || firstPoint || { latitude: 48.8606, longitude: 2.3376 };

  return (
    <View
      style={[
        styles.mapCard,
        { backgroundColor: colors.card, borderColor: colors.separator },
      ]}
      accessible={true}
      accessibilityLabel="Carte interactive du tracé avec lecture temporelle"
    >
      <MapView
        style={styles.map}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: 0.055,
          longitudeDelta: 0.055,
        }}
      >
        {allPoints.length > 1 && (
          <Polyline
            coordinates={allPoints}
            strokeColor={isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,122,255,0.22)'}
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
            title="Première activité"
            pinColor={colors.success}
          />
        )}

        {lastPoint && (
          <Marker
            coordinate={lastPoint}
            title="Dernière activité"
            pinColor={colors.primary}
          />
        )}

        {currentPosition && (
          <Marker
            coordinate={currentPosition}
            title={`Position à ${currentTimeFormatted}`}
            description={currentLabel}
          >
            <View style={[styles.cursorOuter, { backgroundColor: colors.primaryLight }]}>
              <View style={[styles.cursorInner, { backgroundColor: colors.primary }]} />
            </View>
          </Marker>
        )}
      </MapView>

      <BlurView
        intensity={75}
        tint={isDark ? 'dark' : 'light'}
        style={[styles.topHudPill, { borderColor: colors.separator }]}
      >
        <View
          style={[
            styles.liveDot,
            { backgroundColor: isPlaying ? colors.success : colors.primary },
          ]}
        />
        <Text style={[styles.hudTime, { color: colors.text }]}>
          {currentTimeFormatted}
        </Text>
        <Text
          style={[styles.hudLabel, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          · {currentLabel}
        </Text>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  mapCard: {
    height: 250,
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  topHudPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  hudTime: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginRight: 6,
  },
  hudLabel: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  cursorOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  cursorInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
