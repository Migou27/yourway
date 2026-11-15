import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic, triggerMediumHaptic, triggerWarningHaptic } from '../utils/haptics';

const RADIUS_PRESETS = [100, 200, 500];

export default function ExclusionZoneManager({ zones = [], currentLocation, onAddZone, onDeleteZone }) {
  const { colors, isDark } = useTheme();
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState('200');
  const [selectedCoords, setSelectedCoords] = useState(currentLocation);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!currentLocation) return;
    setSelectedCoords(currentLocation);
    if (mapRef.current && typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion({ ...currentLocation, latitudeDelta: 0.025, longitudeDelta: 0.025 }, 200);
    }
  }, [currentLocation?.latitude, currentLocation?.longitude]);

  const handleMapSelect = (evt) => {
    const coord = evt?.nativeEvent?.coordinate;
    if (coord && typeof coord.latitude === 'number') {
      triggerMediumHaptic();
      setSelectedCoords(coord);
    }
  };

  const handleCreate = () => {
    triggerMediumHaptic();
    const parsedRadius = Number(zoneRadius) || 200;
    onAddZone({ name: zoneName.trim() || `Zone (${parsedRadius}m)`, latitude: selectedCoords.latitude, longitude: selectedCoords.longitude, radius: parsedRadius });
    setZoneName('');
  };

  return (
    <View>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">CARTE & ZONES DE NON-SUIVI</Text>
      <View style={[styles.mapCard, { backgroundColor: colors.card, borderColor: colors.separator }]} accessible={true} accessibilityLabel="Carte des zones géographiques de non-suivi">
        <MapView
          ref={mapRef}
          style={styles.map}
          showsUserLocation={true}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          onPress={handleMapSelect}
          onLongPress={handleMapSelect}
          initialRegion={{ latitude: currentLocation.latitude, longitude: currentLocation.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }}
        >
          <Marker coordinate={selectedCoords} title="Nouvelle zone" pinColor={colors.primary} />
          {zones.map((zone) => (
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

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <View style={styles.titleRow}>
          <Ionicons name="shield-outline" size={20} color={colors.danger} />
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
            Ajouter une zone de non-suivi
          </Text>
        </View>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Nom de la zone</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
          value={zoneName}
          onChangeText={setZoneName}
          placeholder="Ex: Domicile, Cabinet Médical, Bureau..."
          placeholderTextColor={colors.textMuted}
          accessible={true}
          accessibilityLabel="Nom de la zone de non-suivi"
          testID="zone-name-input"
        />

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Rayon d’exclusion (en mètres)</Text>
        <View style={styles.presetRow}>
          {RADIUS_PRESETS.map((preset) => {
            const selected = Number(zoneRadius) === preset;
            return (
              <Pressable
                key={preset}
                onPress={() => { triggerSelectionHaptic(); setZoneRadius(String(preset)); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Rayon ${preset} mètres`}
                testID={`radius-preset-${preset}`}
                style={[
                  styles.presetChip,
                  { backgroundColor: selected ? colors.primary : colors.background, borderColor: selected ? colors.primary : colors.separator },
                ]}
              >
                <Text style={[styles.presetText, { color: selected ? '#FFFFFF' : colors.text }]}>{preset} m</Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
          value={zoneRadius}
          onChangeText={setZoneRadius}
          keyboardType="numeric"
          placeholder="200"
          placeholderTextColor={colors.textMuted}
          accessible={true}
          accessibilityLabel="Rayon de la zone en mètres"
          testID="zone-radius-input"
        />

        <Pressable
          onPress={handleCreate}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Ajouter la zone de non-suivi"
          testID="add-zone-button"
          style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
        >
          <Text style={styles.primaryBtnText}>Ajouter la zone de non-suivi</Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
        ZONES ACTIVES ({zones.length})
      </Text>

      <View style={[styles.groupedList, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        {zones.map((zone, idx) => (
          <React.Fragment key={zone.id}>
            <View style={styles.zoneRow} testID={`exclusion-zone-item-${zone.id}`}>
              <View style={styles.zoneInfo}>
                <Text style={[styles.zoneTitle, { color: colors.text }]}>{zone.name}</Text>
                <Text style={[styles.zoneSub, { color: colors.textSecondary }]}>Rayon : {zone.radius} m · Filtrage local iPhone</Text>
              </View>
              <Pressable
                onPress={() => { triggerWarningHaptic(); onDeleteZone(zone.id); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Supprimer la zone ${zone.name}`}
                testID={`delete-zone-${zone.id}`}
                style={({ pressed }) => [styles.deleteBtn, { backgroundColor: colors.dangerLight, opacity: pressed ? 0.7 : 1 }]}
              >
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
            {idx < zones.length - 1 && <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  mapCard: { height: 195, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginBottom: 16 },
  map: { flex: 1 },
  card: { borderRadius: 16, borderCurve: 'continuous', padding: 16, borderWidth: StyleSheet.hairlineWidth, marginBottom: 18 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, borderCurve: 'continuous', paddingHorizontal: 12, fontSize: 15, marginBottom: 12, fontVariant: ['tabular-nums'] },
  presetRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  presetChip: { minHeight: 44, minWidth: 72, paddingHorizontal: 14, borderRadius: 10, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  presetText: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  primaryBtn: { minHeight: 46, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  groupedList: { borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  zoneRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  zoneInfo: { flex: 1, marginRight: 10 },
  zoneTitle: { fontSize: 16, fontWeight: '500' },
  zoneSub: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  deleteBtn: { minHeight: 44, minWidth: 44, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 14 },
});
