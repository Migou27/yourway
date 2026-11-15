import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import { useTheme } from '../../src/context/ThemeContext';
import { useTracking } from '../../src/context/TrackingContext';
import { formatTimeHHMM } from '../../src/utils/trackingFilters';

const PERIOD_OPTIONS = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
];

export default function ActivityScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
}) {
  const { colors, isDark } = useTheme();
  const { getActivitySummary, screenSimState, refreshData } = useTracking();
  const [selectedPeriod, setSelectedPeriod] = useState('day');

  const summary = getActivitySummary(selectedPeriod);

  const isLoading = propLoading !== undefined ? propLoading : screenSimState.isLoading;
  const isError = propError !== undefined ? propError : screenSimState.isError;
  const isOffline = propOffline !== undefined ? propOffline : screenSimState.isOffline;
  const isEmpty = propEmpty !== undefined ? propEmpty : summary.pointCount === 0;

  const centerCoord = summary.firstPoint || { latitude: 48.8606, longitude: 2.3376 };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <View style={styles.topHeader}>
        <Text
          style={[styles.screenTitle, { color: colors.text }]}
          accessibilityRole="header"
        >
          Mon activité
        </Text>

        {/* Sélecteur de période : Jour / Semaine / Mois */}
        <View
          style={[
            styles.segmentedControl,
            { backgroundColor: colors.surfaceSecondary },
          ]}
          accessible={true}
          accessibilityRole="tablist"
          accessibilityLabel="Sélecteur de période Jour, Semaine ou Mois"
        >
          {PERIOD_OPTIONS.map((option) => {
            const isSelected = selectedPeriod === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                style={[
                  styles.segmentButton,
                  isSelected && { backgroundColor: colors.card },
                ]}
                onPress={() => setSelectedPeriod(option.key)}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Afficher l'activité par ${option.label}`}
                testID={`period-selector-${option.key}`}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: isSelected ? colors.primary : colors.textSecondary,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScreenStateWrapper
        isLoading={isLoading}
        isError={isError}
        isEmpty={isEmpty}
        isOffline={isOffline}
        emptyMessage="Aucun parcours enregistré sur cette période."
        onRetry={refreshData}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Carte avec tracé Polyline en fonction de l'heure */}
          <View
            style={[
              styles.mapContainer,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            accessible={true}
            accessibilityLabel="Carte du tracé de vos déplacements sur la période sélectionnée"
          >
            <MapView
              style={styles.map}
              userInterfaceStyle={isDark ? 'dark' : 'light'}
              region={{
                latitude: centerCoord.latitude,
                longitude: centerCoord.longitude,
                latitudeDelta: 0.06,
                longitudeDelta: 0.06,
              }}
            >
              {summary.points.length > 1 && (
                <Polyline
                  coordinates={summary.points}
                  strokeColor={colors.mapPolyline}
                  strokeWidth={4}
                />
              )}
              {summary.firstPoint && (
                <Marker
                  coordinate={summary.firstPoint}
                  title="Première activité"
                  description={summary.firstActivityTime || ''}
                  pinColor={colors.success}
                />
              )}
              {summary.lastPoint && (
                <Marker
                  coordinate={summary.lastPoint}
                  title="Dernière activité"
                  description={summary.lastActivityTime || ''}
                  pinColor={colors.primary}
                />
              )}
            </MapView>
          </View>

          {/* Bornes horaires : Première et Dernière activité */}
          <View style={styles.timestampsRow}>
            <View
              style={[
                styles.timeCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              accessible={true}
              accessibilityLabel={`Première activité à ${summary.firstActivityTime || 'non disponible'}`}
            >
              <View style={[styles.iconBadge, { backgroundColor: colors.successLight }]}>
                <Ionicons name="play-circle-outline" size={22} color={colors.success} />
              </View>
              <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
                Première activité
              </Text>
              <Text style={[styles.timeValue, { color: colors.text }]}>
                {summary.firstActivityTime || '--:--'}
              </Text>
            </View>

            <View
              style={[
                styles.timeCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              accessible={true}
              accessibilityLabel={`Dernière activité à ${summary.lastActivityTime || 'non disponible'}`}
            >
              <View style={[styles.iconBadge, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="flag-outline" size={22} color={colors.primary} />
              </View>
              <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
                Dernière activité
              </Text>
              <Text style={[styles.timeValue, { color: colors.text }]}>
                {summary.lastActivityTime || '--:--'}
              </Text>
            </View>
          </View>

          {/* Résumé distance & points */}
          <View
            style={[
              styles.distanceCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View>
              <Text style={[styles.distanceLabel, { color: colors.textSecondary }]}>
                Distance totale parcourue
              </Text>
              <Text style={[styles.distanceValue, { color: colors.text }]}>
                {summary.totalDistanceKm} km ({summary.totalDistanceMeters} m)
              </Text>
            </View>
            <View style={[styles.pointsPill, { backgroundColor: colors.primaryLight }]}>
              <Text style={[styles.pointsPillText, { color: colors.primary }]}>
                {summary.pointCount} pts GPS
              </Text>
            </View>
          </View>

          {/* Chronologie des points du parcours */}
          <Text
            style={[styles.timelineHeader, { color: colors.text }]}
            accessibilityRole="header"
          >
            Chronologie du tracé
          </Text>

          {summary.points.map((pt, idx) => (
            <View
              key={`${pt.timestamp}-${idx}`}
              style={[
                styles.timelineItem,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.timelineDot, { backgroundColor: colors.primary }]} />
              <View style={styles.timelineInfo}>
                <Text style={[styles.timelineTitle, { color: colors.text }]}>
                  {pt.label || `Point GPS #${idx + 1}`}
                </Text>
                <Text style={[styles.timelineCoords, { color: colors.textSecondary }]}>
                  {pt.latitude.toFixed(4)}, {pt.longitude.toFixed(4)}
                </Text>
              </View>
              <Text style={[styles.timelineHour, { color: colors.primary }]}>
                {formatTimeHHMM(pt.timestamp) || '--:--'}
              </Text>
            </View>
          ))}
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topHeader: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    minWidth: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  mapContainer: {
    height: 230,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  map: {
    flex: 1,
  },
  timestampsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  timeCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  timeLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  timeValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  distanceCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  distanceLabel: {
    fontSize: 13,
  },
  distanceValue: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  pointsPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pointsPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  timelineHeader: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  timelineInfo: {
    flex: 1,
  },
  timelineTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  timelineCoords: {
    fontSize: 12,
    marginTop: 2,
  },
  timelineHour: {
    fontSize: 14,
    fontWeight: '700',
  },
});
