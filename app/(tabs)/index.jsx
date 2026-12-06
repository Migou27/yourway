import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import GlassCard from '../../src/components/GlassCard';
import AppBrandMark from '../../src/components/AppBrandMark';
import HomeMiniMapCard from '../../src/components/HomeMiniMapCard';
import HomeConfigSummary from '../../src/components/HomeConfigSummary';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/context/I18nContext';
import { useDailyActivity } from '../../src/hooks/useDailyActivity';
import { spacing, radius, typography, FLOATING_TAB_BAR_OFFSET } from '../../src/theme/tokens';
import { triggerLightHaptic } from '../../src/utils/haptics';

export default function HomeScreen({ isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline }) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { data, status, error, isOffline: hookOffline, refetch, toggleBackgroundTracking } = useDailyActivity('day');

  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isEmpty = Boolean(propEmpty);
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;

  const { summary, todaySchedule, exclusionZones, activeZonesCount, isTrackingEnabled, trackingStatus, currentLocation } = data;
  const onPrimary = colors.onPrimary || '#FFFFFF';
  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];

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
              <View style={[styles.brandFrame, { borderColor: colors.glassBorder || colors.separator }]}>
                <AppBrandMark size={38} />
              </View>
              <Text
                style={[styles.largeTitle, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                accessibilityRole="header"
              >
                YourWay
              </Text>
            </View>

            <Pressable
              onPress={() => { triggerLightHaptic(); toggleBackgroundTracking(); }}
              accessible={true} accessibilityRole="switch" accessibilityState={{ checked: isTrackingEnabled }}
              accessibilityLabel="Activer ou mettre en pause le suivi GPS en arrière-plan"
              testID="home-tracking-toggle"
              style={({ pressed }) => [
                styles.toggleShadow,
                isTrackingEnabled && { shadowColor: colors.primary, shadowOpacity: isDark ? 0.55 : 0.28 },
                { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
              ]}
            >
              {isTrackingEnabled ? (
                <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.trackingToggleBtn}>
                  <Ionicons name="navigate" size={15} color={onPrimary} />
                  <Text style={[styles.trackingToggleText, { color: onPrimary }]}>Suivi actif</Text>
                </LinearGradient>
              ) : (
                <View style={[styles.trackingToggleBtn, { backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.glassBorder || colors.separator }]}>
                  <Ionicons name="pause" size={15} color={colors.text} />
                  <Text style={[styles.trackingToggleText, { color: colors.text }]}>En pause</Text>
                </View>
              )}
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

          <GlassCard borderRadius={radius.xl}>
            <View style={[styles.walkingHeroRow, { borderBottomColor: colors.separator }]}>
              <View style={styles.walkingHeroLeft}>
                <View style={[styles.walkIconBox, { backgroundColor: colors.walkLight || colors.primaryLight, borderColor: isDark ? 'rgba(46, 213, 152, 0.35)' : 'rgba(14, 124, 91, 0.2)' }]}>
                  <Ionicons name="walk" size={24} color={colors.walk || colors.primary} />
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
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Première</Text>
              </View>
              <View style={styles.metricCol}>
                <Text style={[styles.metricValue, { color: colors.text }]}>{summary.lastActivityTime || '--:--'}</Text>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Dernière</Text>
              </View>
            </View>
          </GlassCard>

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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs, gap: 10 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  brandFrame: { borderRadius: 11, borderWidth: 1, overflow: 'hidden' },
  largeTitle: { ...typography.largeTitle, flexShrink: 1, paddingRight: 4 },
  toggleShadow: { borderRadius: radius.pill, shadowOffset: { width: 0, height: 6 }, shadowRadius: 14 },
  trackingToggleBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 7 },
  trackingToggleText: { fontSize: 14, fontWeight: '700' },
  walkingHeroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, gap: spacing.sm },
  walkingHeroLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  walkIconBox: { width: 46, height: 46, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  walkingHeroTitle: { ...typography.headline, fontSize: 16 },
  walkingHeroSub: { fontSize: 12, ...typography.tabular, marginTop: 2 },
  walkingHeroValue: { ...typography.heroMetric, fontSize: 31 },
  secondaryMetricsRow: { flexDirection: 'row', paddingVertical: 15 },
  metricCol: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  metricDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  metricValue: { ...typography.metricValue, fontSize: 19 },
  metricLabel: { fontSize: 11, marginTop: 3, textAlign: 'center' },
});
