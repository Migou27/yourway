import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import ScreenStateWrapper from '../../src/components/ScreenStateWrapper';
import { useTheme } from '../../src/context/ThemeContext';
import { useTracking } from '../../src/context/TrackingContext';

const RADIUS_PRESETS = [100, 200, 500];

export default function RulesScreen({
  isLoading: propLoading,
  isError: propError,
  isEmpty: propEmpty,
  isOffline: propOffline,
  onScheduleChange,
  onZoneAdded,
}) {
  const { colors, isDark } = useTheme();
  const {
    schedule,
    updateSchedule,
    exclusionZones,
    addExclusionZone,
    removeExclusionZone,
    currentLocation,
    screenSimState,
    refreshData,
  } = useTracking();

  const [startHourInput, setStartHourInput] = useState(schedule.startHour || '08:00');
  const [endHourInput, setEndHourInput] = useState(schedule.endHour || '20:00');
  const [scheduleSavedMessage, setScheduleSavedMessage] = useState('');

  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState('200');
  const [localZones, setLocalZones] = useState(null);

  const displayedZones = localZones !== null ? localZones : exclusionZones;

  const isLoading = propLoading !== undefined ? propLoading : screenSimState.isLoading;
  const isError = propError !== undefined ? propError : screenSimState.isError;
  const isOffline = propOffline !== undefined ? propOffline : screenSimState.isOffline;
  const isEmpty = propEmpty !== undefined ? propEmpty : false;

  const handleSaveSchedule = () => {
    const cleanStart = startHourInput.trim() || '08:00';
    const cleanEnd = endHourInput.trim() || '20:00';
    updateSchedule(cleanStart, cleanEnd, true);
    setScheduleSavedMessage(`Plage horaire active : ${cleanStart} - ${cleanEnd}`);
    if (typeof onScheduleChange === 'function') {
      onScheduleChange({ startHour: cleanStart, endHour: cleanEnd });
    }
  };

  const handleAddZone = () => {
    const parsedRadius = Number(zoneRadius) || 200;
    const trimmedName = zoneName.trim() || `Zone (${parsedRadius}m)`;

    const created = addExclusionZone({
      name: trimmedName,
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      radius: parsedRadius,
    });

    const newZoneObj = created || {
      id: `zone-${Date.now()}`,
      name: trimmedName,
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      radius: parsedRadius,
      enabled: true,
    };

    setLocalZones((prev) => [...(prev !== null ? prev : exclusionZones), newZoneObj]);
    setZoneName('');

    if (typeof onZoneAdded === 'function') {
      onZoneAdded(newZoneObj);
    }
  };

  const handleDeleteZone = (id) => {
    removeExclusionZone(id);
    setLocalZones((prev) =>
      (prev !== null ? prev : exclusionZones).filter((z) => z.id !== id)
    );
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
        emptyMessage="Aucune règle de suivi configurée."
        onRetry={refreshData}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text
            style={[styles.screenTitle, { color: colors.text }]}
            accessibilityRole="header"
          >
            Zones & Horaires
          </Text>
          <Text style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
            Filtrage exécuté localement sur votre iPhone avant tout envoi vers Supabase.
          </Text>

          {/* 1. Définition de la plage horaire de suivi */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <Ionicons name="time-outline" size={22} color={colors.primary} />
              <Text
                style={[styles.cardTitle, { color: colors.text }]}
                accessibilityRole="header"
              >
                Plage horaire de suivi
              </Text>
            </View>

            <View style={styles.scheduleInputsRow}>
              <View style={styles.scheduleField}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Heure de début
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  value={startHourInput}
                  onChangeText={setStartHourInput}
                  placeholder="08:00"
                  placeholderTextColor={colors.textMuted}
                  accessible={true}
                  accessibilityLabel="Heure de début du suivi"
                  testID="schedule-start-input"
                />
              </View>

              <View style={styles.scheduleField}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Heure de fin
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  value={endHourInput}
                  onChangeText={setEndHourInput}
                  placeholder="20:00"
                  placeholderTextColor={colors.textMuted}
                  accessible={true}
                  accessibilityLabel="Heure de fin du suivi"
                  testID="schedule-end-input"
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={handleSaveSchedule}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Enregistrer la plage horaire"
              testID="save-schedule-button"
            >
              <Text style={styles.primaryButtonText}>Enregistrer la plage horaire</Text>
            </TouchableOpacity>

            {Boolean(scheduleSavedMessage) && (
              <Text
                style={[styles.confirmationText, { color: colors.success }]}
                testID="schedule-saved-confirmation"
              >
                {scheduleSavedMessage}
              </Text>
            )}
          </View>

          {/* 2. Carte des zones de non-suivi */}
          <View
            style={[
              styles.mapCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            accessible={true}
            accessibilityLabel="Carte des zones géographiques de non-suivi"
          >
            <MapView
              style={styles.map}
              userInterfaceStyle={isDark ? 'dark' : 'light'}
              initialRegion={{
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              }}
            >
              {displayedZones.map((zone) => (
                <React.Fragment key={zone.id}>
                  <Marker
                    coordinate={{ latitude: zone.latitude, longitude: zone.longitude }}
                    title={zone.name}
                    description={`Rayon d'exclusion : ${zone.radius}m`}
                  />
                  <Circle
                    center={{ latitude: zone.latitude, longitude: zone.longitude }}
                    radius={Number(zone.radius) || 200}
                    fillColor={colors.exclusionFill}
                    strokeColor={colors.exclusionStroke}
                    strokeWidth={2}
                  />
                </React.Fragment>
              ))}
            </MapView>
          </View>

          {/* 3. Ajout d'une zone de non-suivi */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <Ionicons name="shield-outline" size={22} color={colors.danger} />
              <Text
                style={[styles.cardTitle, { color: colors.text }]}
                accessibilityRole="header"
              >
                Ajouter une zone de non-suivi
              </Text>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Nom de la zone
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              value={zoneName}
              onChangeText={setZoneName}
              placeholder="Ex: Bureau, Salle de sport, Médecin..."
              placeholderTextColor={colors.textMuted}
              accessible={true}
              accessibilityLabel="Nom de la zone de non-suivi"
              testID="zone-name-input"
            />

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Rayon d’exclusion (en mètres)
            </Text>
            <View style={styles.presetRow}>
              {RADIUS_PRESETS.map((preset) => {
                const selected = Number(zoneRadius) === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setZoneRadius(String(preset))}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`Rayon ${preset} mètres`}
                    testID={`radius-preset-${preset}`}
                  >
                    <Text
                      style={{
                        color: selected ? '#FFFFFF' : colors.text,
                        fontWeight: '600',
                      }}
                    >
                      {preset} m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              value={zoneRadius}
              onChangeText={setZoneRadius}
              keyboardType="numeric"
              placeholder="200"
              placeholderTextColor={colors.textMuted}
              accessible={true}
              accessibilityLabel="Rayon de la zone en mètres"
              testID="zone-radius-input"
            />

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={handleAddZone}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Ajouter la zone de non-suivi"
              testID="add-zone-button"
            >
              <Text style={styles.primaryButtonText}>Ajouter la zone de non-suivi</Text>
            </TouchableOpacity>
          </View>

          {/* 4. Liste des zones actives */}
          <Text
            style={[styles.listTitle, { color: colors.text }]}
            accessibilityRole="header"
          >
            Zones de non-suivi configurées ({displayedZones.length})
          </Text>

          {displayedZones.map((zone) => (
            <View
              key={zone.id}
              style={[
                styles.zoneRow,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              testID={`exclusion-zone-item-${zone.id}`}
            >
              <View style={styles.zoneInfo}>
                <Text style={[styles.zoneTitle, { color: colors.text }]}>
                  {zone.name}
                </Text>
                <Text style={[styles.zoneSub, { color: colors.textSecondary }]}>
                  Rayon : {zone.radius} m • Filtrage Haversine local
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.deleteZoneBtn, { backgroundColor: colors.dangerLight }]}
                onPress={() => handleDeleteZone(zone.id)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Supprimer la zone ${zone.name}`}
                testID={`delete-zone-${zone.id}`}
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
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
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 32,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  screenSubtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  card: {
    padding: 16,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  scheduleInputsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  scheduleField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  presetChip: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButton: {
    minHeight: 46,
    minWidth: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  confirmationText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  mapCard: {
    height: 200,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  map: {
    flex: 1,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  zoneInfo: {
    flex: 1,
    marginRight: 10,
  },
  zoneTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  zoneSub: {
    fontSize: 12,
    marginTop: 2,
  },
  deleteZoneBtn: {
    minHeight: 44,
    minWidth: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
