import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic } from '../utils/haptics';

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

  return (
    <View
      style={[
        styles.cardContainer,
        { backgroundColor: colors.card, borderColor: colors.separator },
      ]}
      accessible={true}
      accessibilityLabel="Mini-carte du tracé d’aujourd’hui"
    >
      <View style={styles.mapWrapper}>
        <MapView
          style={styles.map}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          initialRegion={{
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
            latitudeDelta: 0.042,
            longitudeDelta: 0.042,
          }}
        >
          <Marker
            coordinate={currentLocation}
            title="Position actuelle"
            description={scheduleText}
          />
          {points.length > 1 && (
            <Polyline
              coordinates={points}
              strokeColor={colors.mapPolyline}
              strokeWidth={4}
            />
          )}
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
          <Text
            style={[styles.pillText, { color: colors.text }]}
            numberOfLines={1}
          >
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
        accessibilityLabel="Ouvrir le lecteur temporel et rejouer le tracé du jour"
        testID="home-open-replay-btn"
        style={({ pressed }) => [
          styles.replayFooterBtn,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.separator,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <View style={styles.replayLeft}>
          <View style={[styles.replayIconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="play" size={16} color={colors.primary} />
          </View>
          <View>
            <Text style={[styles.replayTitle, { color: colors.text }]}>
              Rejouer le tracé du jour
            </Text>
            <Text style={[styles.replaySubtitle, { color: colors.textSecondary }]}>
              Lecture automatique & barre de défilement horaire
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 22,
  },
  mapWrapper: {
    height: 210,
    width: '100%',
    position: 'relative',
  },
  map: {
    flex: 1,
  },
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
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  replayFooterBtn: {
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  replayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  replayIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderCurve: 'continuous',
    justifyContent: 'center',
    alignItems: 'center',
  },
  replayTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  replaySubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
});
