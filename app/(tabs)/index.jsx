import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import HomeMiniMapCard from '../../src/components/HomeMiniMapCard';
import HomeConfigSummary from '../../src/components/HomeConfigSummary';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/context/I18nContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { triggerLightHaptic } from '../../src/utils/haptics';

export default function HomeScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const {
    data,
    status,
    error,
    isOffline: hookOffline,
    refetch,
    toggleBackgroundTracking,
  } = useDailyActivity('day');

  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isEmpty = Boolean(propEmpty);
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  const {
    summary,
    todaySchedule,
    exclusionZones,
    activeZonesCount,
    isTrackingEnabled,
    trackingStatus,
    currentLocation,
  } = data;

  const statusMeta = {
    active: { label: t('status.active'), color: colors.success },
    out_of_schedule: { label: t('status.out_of_schedule'), color: colors.warning },
    in_exclusion_zone: { label: t('status.in_exclusion_zone'), color: colors.danger },
    paused: { label: t('status.paused'), color: colors.textMuted },
  }[trackingStatus] || { label: t('status.active'), color: colors.success };

  const scheduleText = todaySchedule.enabled
    ? `${todaySchedule.startHour} – ${todaySchedule.endHour}`
    : 'Jour désactivé';

  const walkKm = summary.walkingDistanceKm ?? 0;
  const stepsCount = summary.steps ?? 0;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenStateWrapper
        isLoading={isLoading}
        isError={isError}
        isEmpty={isEmpty}
        isOffline={isOffline}
        errorMessage={error || undefined}
        emptyMessage="Aucun déplacement enregistré aujourd’hui sur votre plage horaire."
        onRetry={refetch}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.headerRow}>
            <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
              YourWay
            </Text>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                toggleBackgroundTracking();
              }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityState={{ checked: isTrackingEnabled }}
              accessibilityLabel="Activer ou mettre en pause le suivi GPS en arrière-plan"
              testID="home-tracking-toggle"
              style={({ pressed }) => [
                styles.trackingToggleBtn,
                {
                  backgroundColor: isTrackingEnabled ? colors.primary : colors.surfaceSecondary,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Ionicons
                name={isTrackingEnabled ? 'locate' : 'pause'}
                size={15}
                color={isTrackingEnabled ? '#FFFFFF' : colors.text}
              />
              <Text style={[styles.trackingToggleText, { color: isTrackingEnabled ? '#FFFFFF' : colors.text }]}>
                {isTrackingEnabled ? 'Suivi actif' : 'En pause'}
              </Text>
            </Pressable>
          </View>

          <HomeMiniMapCard
            currentLocation={currentLocation}
            points={summary.points}
            exclusionZones={exclusionZones}
            statusLabel={statusMeta.label}
            statusColor={statusMeta.color}
            scheduleText={scheduleText}
            onOpenReplay={() => router.push('/(tabs)/activity')}
          />

          <View style={[styles.metricsCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
            <View style={[styles.walkingHeroRow, { borderBottomColor: colors.separator }]}>
              <View style={styles.walkingHeroLeft}>
                <View style={[styles.walkIconBox, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="walk-outline" size={22} color={colors.primary} />
                </View>
                <View>
                  <Text style={[styles.walkingHeroTitle, { color: colors.text }]}>Distance marchée</Text>
                  <Text style={[styles.walkingHeroSub, { color: colors.textSecondary }]}>
                    {summary.isHardwarePedometer ? 'Podomètre iPhone' : 'Estimation marche'} · {stepsCount} pas
                  </Text>
                </View>
              </View>
              <Text style={[styles.walkingHeroValue, { color: colors.primary }]}>{walkKm} km</Text>
            </View>

            <View style={styles.secondaryMetricsRow}>
              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: colors.text }]}>{summary.totalDistanceKm} km</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Trajet total · {summary.pointCount || 0} pts
                </Text>
              </View>
              <View style={[styles.metricCol, styles.metricDivider, { borderColor: colors.separator }]}>
                <Text style={[styles.metricValue, { color: colors.text }]}>{summary.firstActivityTime || '--:--'}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Première activité</Text>
              </View>
              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: colors.text }]}>{summary.lastActivityTime || '--:--'}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Dernière activité</Text>
              </View>
            </View>
          </View>

          <HomeConfigSummary
            todaySchedule={todaySchedule}
            activeZonesCount={activeZonesCount}
            onNavigateRules={() => router.push('/(tabs)/rules')}
          />
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 14 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.4 },
  trackingToggleBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackingToggleText: { fontSize: 14, fontWeight: '600' },
  metricsCard: {
    borderRadius: 18, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth, marginBottom: 14, overflow: 'hidden',
  },
  walkingHeroRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  walkingHeroLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  walkIconBox: { width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  walkingHeroTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
  walkingHeroSub: { fontSize: 12, fontVariant: ['tabular-nums'], marginTop: 1 },
  walkingHeroValue: { fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  secondaryMetricsRow: { flexDirection: 'row', paddingVertical: 12 },
  metricCol: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  metricDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  metricValue: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  metricLabel: { fontSize: 11, marginTop: 3, textAlign: 'center' },
});
