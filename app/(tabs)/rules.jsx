import React, { useState } from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import WeeklyScheduleCard from '../../src/components/WeeklyScheduleCard';
import ExclusionZoneManager from '../../src/components/ExclusionZoneManager';
import FavoriteTransitManager from '../../src/components/FavoriteTransitManager';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useExclusionZones } from '../../src/hooks/useExclusionZones';

export default function RulesScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
  onScheduleChange,
  onZoneAdded,
}) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const { data, status, error, isOffline: hookOffline, refetch, actions } = useExclusionZones();
  const { schedule, exclusionZones, favoriteRoutes = [], currentLocation } = data;
  const [localZones, setLocalZones] = useState(null);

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

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenStateWrapper
        isLoading={isLoading} isError={isError} isEmpty={isEmpty} isOffline={isOffline}
        errorMessage={error || undefined} emptyMessage="Aucune règle de suivi configurée." onRetry={refetch}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
            Zones & Horaires
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Définissez vos plages autorisées par défaut ou par jour, vos zones privées et vos lignes favorites.
          </Text>

          <WeeklyScheduleCard
            schedule={schedule}
            onSaveGenericSchedule={handleSaveGenericSchedule}
            onUpdateDay={actions.updateDaySchedule}
          />

          <ExclusionZoneManager
            zones={displayedZones}
            currentLocation={currentLocation}
            onAddZone={handleAddZone}
            onDeleteZone={handleDeleteZone}
          />

          <FavoriteTransitManager
            routes={favoriteRoutes}
            isAuthenticated={isAuthenticated}
            onPromptCloudAccount={() => router.push('/(auth)/register')}
            onAddRoute={actions.addFavoriteRoute}
            onDeleteRoute={actions.removeFavoriteRoute}
            onToggleRoute={actions.toggleFavoriteRoute}
          />
        </ScrollView>
      </ScreenStateWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 32 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 16 },
});
