import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import { useTheme } from '../../src/context/ThemeContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useI18n } from '../../src/context/I18nContext';

export default function HomeScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
}) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const {
    schedule,
    exclusionZones,
    isTrackingEnabled,
    toggleBackgroundTracking,
    trackingStatus,
    currentLocation,
    getActivitySummary,
    screenSimState,
    refreshData,
  } = useTracking();

  const todaySummary = getActivitySummary('day');

  const isLoading = propLoading !== undefined ? propLoading : screenSimState.isLoading;
  const isError = propError !== undefined ? propError : screenSimState.isError;
  const isOffline = propOffline !== undefined ? propOffline : screenSimState.isOffline;
  const isEmpty = propEmpty !== undefined ? propEmpty : todaySummary.pointCount === 0;

  const statusMeta = {
    active: {
      label: t('status.active'),
      color: colors.success,
      bg: colors.successLight,
      icon: 'radio-button-on',
    },
    out_of_schedule: {
      label: t('status.out_of_schedule'),
      color: colors.warning,
      bg: colors.warningLight,
      icon: 'time-outline',
    },
    in_exclusion_zone: {
      label: t('status.in_exclusion_zone'),
      color: colors.danger,
      bg: colors.dangerLight,
      icon: 'shield-Half-outline',
    },
    paused: {
      label: t('status.paused'),
      color: colors.textMuted,
      bg: colors.surfaceSecondary,
      icon: 'pause-circle-outline',
    },
  }[trackingStatus] || {
    label: t('status.active'),
    color: colors.success,
    bg: colors.successLight,
    icon: 'radio-button-on',
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenStateWrapper
        isLoading={isLoading}
        isError={isError}
        isEmpty={isEmpty}
        isOffline={isOffline}
        emptyMessage="Aucune activité enregistrée aujourd’hui pendant votre plage horaire."
        onRetry={refreshData}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* En-tête */}
          <View style={styles.headerRow}>
            <View>
              <Text
                style={[styles.screenTitle, { color: colors.text }]}
                accessibilityRole="header"
              >
                YourWay
              </Text>
              <Text style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
                Plage active : {schedule.startHour} – {schedule.endHour}
              </Text>
            </View>
            <TouchableOpacity
              style={[
                styles.trackingToggleBtn,
                {
                  backgroundColor: isTrackingEnabled ? colors.primary : colors.surfaceSecondary,
                },
              ]}
              onPress={toggleBackgroundTracking}
              accessible={true}
              accessibilityRole="switch"
              accessibilityState={{ checked: isTrackingEnabled }}
              accessibilityLabel="Activer ou suspendre le suivi GPS en arrière-plan"
              testID="home-tracking-toggle"
            >
              <Ionicons
                name={isTrackingEnabled ? 'locate' : 'locate-outline'}
                size={18}
                color={isTrackingEnabled ? '#FFFFFF' : colors.text}
              />
              <Text
                style={[
                  styles.trackingToggleText,
                  { color: isTrackingEnabled ? '#FFFFFF' : colors.text },
                ]}
              >
                {isTrackingEnabled ? 'Actif' : 'Pause'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Badge de statut temps réel */}
          <View
            style={[
              styles.statusCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            accessible={true}
            accessibilityRole="summary"
            accessibilityLabel={`Statut actuel : ${statusMeta.label}`}
          >
            <View style={[styles.statusBadgeIcon, { backgroundColor: statusMeta.bg }]}>
              <Ionicons name="pulse" size={22} color={statusMeta.color} />
            </View>
            <View style={styles.statusTextContainer}>
              <Text style={[styles.statusLabel, { color: statusMeta.color }]}>
                {statusMeta.label}
              </Text>
              <Text style={[styles.statusSubtext, { color: colors.textSecondary }]}>
                {exclusionZones.length} zone(s) de non-suivi filtrée(s) localement
              </Text>
            </View>
          </View>

          {/* Carte Apple Maps centrée sur la position actuelle */}
          <View
            style={[
              styles.mapCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            accessible={true}
            accessibilityLabel="Carte centrée sur votre position actuelle et parcours du jour"
          >
            <MapView
              style={styles.map}
              userInterfaceStyle={isDark ? 'dark' : 'light'}
              initialRegion={{
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
                latitudeDelta: 0.045,
                longitudeDelta: 0.045,
              }}
            >
              <Marker
                coordinate={currentLocation}
                title="Position actuelle"
                description="Suivi YourWay iOS"
              />
              {todaySummary.points.length > 1 && (
                <Polyline
                  coordinates={todaySummary.points}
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
          </View>

          {/* Résumé rapide de la journée */}
          <Text
            style={[styles.sectionHeader, { color: colors.text }]}
            accessibilityRole="header"
          >
            Résumé de la journée
          </Text>

          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="sunny-outline" size={22} color={colors.primary} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {todaySummary.firstActivityTime || '--:--'}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Première activité
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="moon-outline" size={22} color={colors.primary} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {todaySummary.lastActivityTime || '--:--'}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Dernière activité
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="walk-outline" size={22} color={colors.success} />
              <Text style={[styles.statValue, { color: colors.text }]}>
                {todaySummary.totalDistanceKm} km
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Distance du jour
              </Text>
            </View>
          </View>

          {/* Raccourci rapide vers Zones & Horaires */}
          <TouchableOpacity
            style={[
              styles.quickLinkCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => router.push('/(tabs)/rules')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Configurer la plage horaire et les zones de non-suivi"
          >
            <View style={styles.quickLinkLeft}>
              <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
              <View style={styles.quickLinkTexts}>
                <Text style={[styles.quickLinkTitle, { color: colors.text }]}>
                  Protection de la vie privée
                </Text>
                <Text style={[styles.quickLinkSub, { color: colors.textSecondary }]}>
                  Horaires {schedule.startHour}–{schedule.endHour} • {exclusionZones.length} zones d’exclusion
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  screenSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  trackingToggleBtn: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 14,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  trackingToggleText: {
    fontSize: 14,
    fontWeight: '700',
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  statusBadgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statusTextContainer: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusSubtext: {
    fontSize: 13,
    marginTop: 2,
  },
  mapCard: {
    height: 240,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  map: {
    flex: 1,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 18,
  },
  statBox: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  quickLinkCard: {
    minHeight: 60,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickLinkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  quickLinkTexts: {
    marginLeft: 12,
    flex: 1,
  },
  quickLinkTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  quickLinkSub: {
    fontSize: 13,
    marginTop: 2,
  },
});
