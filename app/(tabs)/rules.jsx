import React, { useState, useEffect } from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import SegmentedControl from '../../src/components/SegmentedControl';
import WeeklyScheduleCard from '../../src/components/WeeklyScheduleCard';
import ExclusionZoneManager from '../../src/components/ExclusionZoneManager';
import FavoriteTransitManager from '../../src/components/FavoriteTransitManager';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useExclusionZones } from '../../src/hooks/useExclusionZones';
import { spacing, typography, FLOATING_TAB_BAR_OFFSET } from '../../src/theme/tokens';

const RULE_TABS = [
  { key: 'hours', label: 'Horaires', icon: 'time-outline' },
  { key: 'zones', label: 'Zones', icon: 'shield-outline' },
  { key: 'transit', label: 'Transports', icon: 'train-outline' },
];

export default function RulesScreen({
  isLoading: propLoading, isError: propError, isEmpty: propEmpty, isOffline: propOffline,
  onScheduleChange, onZoneAdded,
}) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { data, status, error, isOffline: hookOffline, refetch, actions } = useExclusionZones();
  const { schedule, exclusionZones, favoriteRoutes = [], currentLocation } = data;
  const [localZones, setLocalZones] = useState(null);
  const [activeTab, setActiveTab] = useState('hours');

  useEffect(() => {
    if (params?.tab && ['hours', 'zones', 'transit'].includes(String(params.tab))) {
      setActiveTab(String(params.tab));
    }
  }, [params?.tab]);

  const displayedZones = localZones !== null ? localZones : exclusionZones;
  const isLoading = propLoading !== undefined ? propLoading : status === 'loading';
  const isError = propError !== undefined ? propError : status === 'error';
  const isOffline = propOffline !== undefined ? propOffline : hookOffline;
  const isEmpty = propEmpty !== undefined ? propEmpty : false;

  const handleSaveGenericSchedule = (startHour, endHour) => {
    actions.updateSchedule(startHour, endHour, true);
    if (typeof onScheduleChange === 'function') onScheduleChange({ startHour, endHour });
  };

  const handleAddZone = (zonePayload) => {
    const created = actions.addExclusionZone(zonePayload);
    const newZoneObj = created || { id: `zone-${Date.now()}`, ...zonePayload, enabled: true };
    setLocalZones((prev) => [...(prev !== null ? prev : exclusionZones), newZoneObj]);
    if (typeof onZoneAdded === 'function') onZoneAdded(newZoneObj);
  };

  const handleDeleteZone = (zoneId) => {
    actions.removeExclusionZone(zoneId);
    setLocalZones((prev) => (prev !== null ? prev : exclusionZones).filter((z) => z.id !== zoneId));
  };

  const tabCount = { hours: null, zones: displayedZones.length, transit: favoriteRoutes.length };
  const tabHint = {
    hours: 'Choisissez quand YourWay enregistre automatiquement vos déplacements.',
    zones: 'Ajoutez vos lieux privés (domicile, travail) : le suivi se met en pause dès que vous y entrez.',
    transit: 'Ajoutez vos lignes habituelles pour compléter vos trajets sous terre ou en train.',
  }[activeTab];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <TopographicBackdrop />
      <ScreenStateWrapper
        isLoading={isLoading} isError={isError} isEmpty={isEmpty} isOffline={isOffline}
        errorMessage={error || undefined} emptyMessage="Aucune règle configurée." onRetry={refetch}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">Mes règles</Text>

          <SegmentedControl
            selectedKey={activeTab}
            onSelect={(opt) => setActiveTab(opt.key)}
            accessibilityLabel="Catégories de règles : Horaires, Zones privées ou Transports"
            options={RULE_TABS.map((tab) => {
              const count = tabCount[tab.key];
              return {
                ...tab,
                label: `${tab.label}${count > 0 ? ` (${count})` : ''}`,
                testID: `rules-tab-${tab.key}`,
                accessibilityLabel: `Onglet ${tab.label}${count ? `, ${count} enregistré` : ''}`,
              };
            })}
          />

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{tabHint}</Text>

          {activeTab === 'hours' && (
            <WeeklyScheduleCard
              schedule={schedule}
              onSaveGenericSchedule={handleSaveGenericSchedule}
              onUpdateDay={actions.updateDaySchedule}
            />
          )}

          {activeTab === 'zones' && (
            <ExclusionZoneManager
              zones={displayedZones}
              currentLocation={currentLocation}
              onAddZone={handleAddZone}
              onDeleteZone={handleDeleteZone}
            />
          )}

          {activeTab === 'transit' && (
            <FavoriteTransitManager
              routes={favoriteRoutes}
              isAuthenticated={isAuthenticated}
              onPromptCloudAccount={() => router.push('/(auth)/register')}
              onAddRoute={actions.addFavoriteRoute}
              onDeleteRoute={actions.removeFavoriteRoute}
              onToggleRoute={actions.toggleFavoriteRoute}
            />
          )}
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: FLOATING_TAB_BAR_OFFSET },
  largeTitle: { ...typography.largeTitle, marginBottom: spacing.md },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: spacing.md, marginBottom: spacing.lg },
});
