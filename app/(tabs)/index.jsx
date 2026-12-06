import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import AppBrandMark from '../../src/components/AppBrandMark';
import HomeMiniMapCard from '../../src/components/HomeMiniMapCard';
import HomeConfigSummary from '../../src/components/HomeConfigSummary';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/context/I18nContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { spacing, radius, typography, FLOATING_TAB_BAR_OFFSET } from '../../src/theme/tokens';
import { triggerLightHaptic } from '../../src/utils/haptics';

export default function HomeScreen({ isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { data, status, error, isOffline: hookOffline, refetch, toggleBackgroundTracking } = useDailyActivity('day');

  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isEmpty = Boolean(propEmpty);
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  const { summary, todaySchedule, exclusionZones, activeZonesCount, isTrackingEnabled, trackingStatus, currentLocation } = data;
  const onPrimary = colors.onPrimary || '#FFFFFF';

  const statusMeta = {
    active: { label: t('status.active'), color: colors.walk || colors.success },
    out_of_schedule: { label: t('status.out_of_schedule'), color: colors.warning },
    in_exclusion_zone: { label: t('status.in_exclusion_zone'), color: colors.danger },
    paused: { label: t('status.paused'), color: colors.textMuted },
  }[trackingStatus] || { label: t('status.active'), color: colors.walk || colors.success };

  const scheduleText = todaySchedule.enabled ? `${todaySchedule.startHour} – ${todaySchedule.endHour}` : 'Jour désactivé';
  const walkKm = summary.walkingDistanceKm ?? 0;
  const stepsCount = summary.steps ?? 0;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <TopographicBackdrop />
      <ScreenStateWrapper
        isLoading={isLoading} isError={isError} isEmpty={isEmpty} isOffline={isOffline}
        errorMessage={error || undefined}
        emptyMessage="Aucun déplacement enregistré aujourd’hui sur votre plage horaire."
        onRetry={refetch}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={styles.brandRow}>
              <AppBrandMark size={34} />
              <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">YourWay</Text>
            </View>

            <Pressable
              onPress={() => { triggerLightHaptic(); toggleBackgroundTracking(); }}
              accessible={true} accessibilityRole="switch" accessibilityState={{ checked: isTrackingEnabled }}
              accessibilityLabel="Activer ou mettre en pause le suivi GPS en arrière-plan"
              testID="home-tracking-toggle"
              style={({ pressed }) => [
                styles.trackingToggleBtn,
                {
                  backgroundColor: isTrackingEnabled ? colors.primary : colors.surfaceSecondary,
                  opacity: pressed ? 0.8 : 1,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <Ionicons name={isTrackingEnabled ? 'locate' : 'pause'} size={15} color={isTrackingEnabled ? onPrimary : colors.text} />
              <Text style={[styles.trackingToggleText, { color: isTrackingEnabled ? onPrimary : colors.text }]}>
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

          <View style={[styles.metricsCard, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
            <View style={[styles.walkingHeroRow, { borderBottomColor: colors.separator }]}>
              <View style={styles.walkingHeroLeft}>
                <View style={[styles.walkIconBox, { backgroundColor: colors.walkLight || colors.primaryLight }]}>
                  <Ionicons name="walk-outline" size={22} color={colors.walk || colors.primary} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={[styles.walkingHeroTitle, { color: colors.text }]}>Distance marchée</Text>
                  <Text style={[styles.walkingHeroSub, { color: colors.textSecondary }]}>
                    {stepsCount > 0 ? `${stepsCount.toLocaleString('fr-FR')} pas aujourd’hui` : 'Calculée par votre iPhone'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.walkingHeroValue, { color: colors.walk || colors.primary }]}>{walkKm} km</Text>
            </View>

            <View style={styles.secondaryMetricsRow}>
              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: colors.primary }]}>{summary.totalDistanceKm} km</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Trajet total</Text>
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
            onNavigateRules={(tab = 'hours') => router.push({ pathname: '/(tabs)/rules', params: { tab } })}
          />
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flexOne: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingBottom: FLOATING_TAB_BAR_OFFSET, gap: spacing.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  largeTitle: { ...typography.largeTitle },
  trackingToggleBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackingToggleText: { fontSize: 14, fontWeight: '600' },
  metricsCard: { borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden' },
  walkingHeroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, gap: spacing.sm },
  walkingHeroLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  walkIconBox: { width: 42, height: 42, borderRadius: radius.md, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  walkingHeroTitle: { ...typography.headline },
  walkingHeroSub: { fontSize: 12, ...typography.tabular, marginTop: 2 },
  walkingHeroValue: { ...typography.heroMetric },
  secondaryMetricsRow: { flexDirection: 'row', paddingVertical: 14 },
  metricCol: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  metricDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  metricValue: { ...typography.metricValue },
  metricLabel: { fontSize: 11, marginTop: 3, textAlign: 'center' },
});
