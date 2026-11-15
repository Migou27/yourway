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
  const isEmpty = propEmpty !== undefined ? propEmpty : status === 'empty';
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  const {
    summary,
    todaySchedule,
    exclusionZones,
    activeZonesCount,
    isTrackingEnabled,
    trackingStatus,
    currentLocation,
    isAuthenticated,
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
            <View>
              <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
                YourWay
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {todaySchedule.dayLabel} · {scheduleText}
              </Text>
            </View>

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
                  opacity: pressed ? 0.7 : 1,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <Ionicons
                name={isTrackingEnabled ? 'locate' : 'pause'}
                size={16}
                color={isTrackingEnabled ? '#FFFFFF' : colors.text}
              />
              <Text style={[styles.trackingToggleText, { color: isTrackingEnabled ? '#FFFFFF' : colors.text }]}>
                {isTrackingEnabled ? 'Suivi actif' : 'En pause'}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
            RÉSUMÉ DE LA JOURNÉE
          </Text>

          <View style={styles.metricsRow}>
            <View style={[styles.metricHeroCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <Text style={[styles.metricHeroValue, { color: colors.text }]}>{summary.totalDistanceKm} km</Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Distance du jour</Text>
            </View>
            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <Text style={[styles.metricTimeValue, { color: colors.text }]}>{summary.firstActivityTime || '--:--'}</Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Première activité</Text>
            </View>
            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <Text style={[styles.metricTimeValue, { color: colors.text }]}>{summary.lastActivityTime || '--:--'}</Text>
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Dernière activité</Text>
            </View>
          </View>

          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
            APERÇU DU TRACÉ DU JOUR
          </Text>

          <HomeMiniMapCard
            currentLocation={currentLocation}
            points={summary.points}
            exclusionZones={exclusionZones}
            statusLabel={statusMeta.label}
            statusColor={statusMeta.color}
            scheduleText={scheduleText}
            onOpenReplay={() => router.push('/(tabs)/activity')}
          />

          <HomeConfigSummary
            todaySchedule={todaySchedule}
            activeZonesCount={activeZonesCount}
            pointCount={summary.pointCount}
            isAuthenticated={isAuthenticated}
            onNavigateRules={() => router.push('/(tabs)/rules')}
            onNavigateActivity={() => router.push('/(tabs)/activity')}
            onNavigateSettings={() => router.push('/(tabs)/settings')}
            onOpenOnboarding={() => router.push('/onboarding')}
          />
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 28 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 18 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
  trackingToggleBtn: { minHeight: 44, minWidth: 108, paddingHorizontal: 14, borderRadius: 22, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  trackingToggleText: { fontSize: 14, fontWeight: '600' },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  metricsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  metricHeroCard: { flex: 1.25, padding: 14, borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'space-between' },
  metricCard: { flex: 1, padding: 14, borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'space-between' },
  metricHeroValue: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  metricTimeValue: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
  metricLabel: { fontSize: 12, marginTop: 6 },
});
