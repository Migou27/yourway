import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import ZonePickerModal from './ZonePickerModal';
import { triggerSelectionHaptic, triggerMediumHaptic, triggerWarningHaptic } from '../utils/haptics';

const RADIUS_PRESETS = [100, 200, 500];
const QUICK_ZONES = ['Domicile', 'Travail', 'Campus', 'Cabinet médical'];

export default function ExclusionZoneManager({ zones = [], currentLocation, onAddZone, onDeleteZone }) {
  const { colors, isDark } = useTheme();
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState('200');
  const [selectedCoords, setSelectedCoords] = useState(currentLocation);
  const [locationLabel, setLocationLabel] = useState('Ma position actuelle (200 m autour par défaut)');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const mapRef = useRef(null);
  const hasManualSelectionRef = useRef(false);

  useEffect(() => {
    if (!currentLocation || hasManualSelectionRef.current || isModalOpen) return;
    setSelectedCoords(currentLocation);
    if (mapRef.current && typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion({ ...currentLocation, latitudeDelta: 0.025, longitudeDelta: 0.025 }, 200);
    }
  }, [currentLocation?.latitude, currentLocation?.longitude, isModalOpen]);

  const handleMapSelect = (evt) => {
    const coord = evt?.nativeEvent?.coordinate;
    if (coord && typeof coord.latitude === 'number') {
      triggerMediumHaptic();
      hasManualSelectionRef.current = true;
      setSelectedCoords(coord);
      setLocationLabel(`Point sur carte (${coord.latitude.toFixed(4)}, ${coord.longitude.toFixed(4)})`);
    }
  };

  const handleCreate = () => {
    triggerMediumHaptic();
    const parsedRadius = Number(zoneRadius) || 200;
    onAddZone({ name: zoneName.trim() || `Zone (${parsedRadius}m)`, latitude: selectedCoords.latitude, longitude: selectedCoords.longitude, radius: parsedRadius });
    hasManualSelectionRef.current = false;
    setZoneName('');
    setZoneRadius('200');
  };

  return (
    <View>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">CARTE & ZONES DE NON-SUIVI</Text>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <View style={styles.titleRow}>
          <Ionicons name="shield-outline" size={20} color={colors.danger} />
          <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">Ajouter une zone privée (200 m par défaut)</Text>
        </View>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>1. Cherchez une adresse/ville officielle ou touchez un point sur la carte :</Text>

        <Pressable onPress={() => { triggerSelectionHaptic(); setIsModalOpen(true); }} accessible={true} accessibilityRole="button" accessibilityLabel="Ouvrir la carte ou rechercher une adresse pour définir la zone" testID="open-zone-picker-modal-button" style={({ pressed }) => [styles.mapPickerTrigger, { backgroundColor: colors.primaryLight, borderColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}>
          <Ionicons name="map-outline" size={20} color={colors.primary} />
          <View style={styles.triggerTextWrap}>
            <Text style={[styles.triggerTitle, { color: colors.primary }]}>Chercher une adresse ou pointer sur la carte</Text>
            <Text style={[styles.triggerSub, { color: colors.textSecondary }]} numberOfLines={1}>{locationLabel}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>2. Type ou nom du lieu à exclure</Text>
        <View style={styles.quickRow}>
          {QUICK_ZONES.map((presetName) => {
            const active = zoneName === presetName;
            return (
              <Pressable key={presetName} onPress={() => { triggerSelectionHaptic(); setZoneName(presetName); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`Choisir le nom de zone ${presetName}`} style={[styles.quickChip, { backgroundColor: active ? colors.primary : colors.background, borderColor: active ? colors.primary : colors.separator }]}>
                <Text style={[styles.quickChipText, { color: active ? '#FFFFFF' : colors.text }]}>{presetName}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]} value={zoneName} onChangeText={setZoneName} placeholder="Ou saisissez un nom (ex: Domicile, Cabinet Médical...)" placeholderTextColor={colors.textMuted} accessible={true} accessibilityLabel="Nom de la zone de non-suivi" testID="zone-name-input" />

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>3. Rayon autour du point (200 m par défaut)</Text>
        <View style={styles.presetRow}>
          {RADIUS_PRESETS.map((preset) => {
            const selected = Number(zoneRadius) === preset;
            return (
              <Pressable key={preset} onPress={() => { triggerSelectionHaptic(); setZoneRadius(String(preset)); }} accessible={true} accessibilityRole="button" accessibilityLabel={`Rayon ${preset} mètres`} testID={`radius-preset-${preset}`} style={[styles.presetChip, { backgroundColor: selected ? colors.primary : colors.background, borderColor: selected ? colors.primary : colors.separator }]}>
                <Text style={[styles.presetText, { color: selected ? '#FFFFFF' : colors.text }]}>{preset} m</Text>
              </Pressable>
            );
          })}
          <TextInput style={[styles.radiusInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]} value={zoneRadius} onChangeText={setZoneRadius} keyboardType="numeric" placeholder="200" placeholderTextColor={colors.textMuted} accessible={true} accessibilityLabel="Rayon de la zone en mètres" testID="zone-radius-input" />
        </View>

        <Pressable onPress={handleCreate} accessible={true} accessibilityRole="button" accessibilityLabel="Ajouter la zone de non-suivi" testID="add-zone-button" style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
          <Text style={[styles.primaryBtnText, { color: colors.onPrimary || '#FFFFFF' }]}>Ajouter la zone ({Number(zoneRadius) || 200} m)</Text>
        </Pressable>
      </View>

      <View style={[styles.mapCard, { backgroundColor: colors.card }]}>
        <MapView ref={mapRef} style={styles.map} showsUserLocation={true} userInterfaceStyle={isDark ? 'dark' : 'light'} onPress={handleMapSelect} initialRegion={{ latitude: currentLocation.latitude, longitude: currentLocation.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }}>
          <Marker coordinate={selectedCoords} title="Aperçu nouvelle zone" pinColor={colors.primary} />
          <Circle center={selectedCoords} radius={Number(zoneRadius) || 200} fillColor={colors.exclusionFill} strokeColor={colors.exclusionStroke} strokeWidth={1.5} />
          {zones.map((zone) => (
            <React.Fragment key={zone.id}>
              <Marker coordinate={{ latitude: zone.latitude, longitude: zone.longitude }} title={zone.name} />
              <Circle center={{ latitude: zone.latitude, longitude: zone.longitude }} radius={Number(zone.radius) || 200} fillColor={colors.exclusionFill} strokeColor={colors.exclusionStroke} strokeWidth={2} />
            </React.Fragment>
          ))}
        </MapView>
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">ZONES ACTIVES ({zones.length})</Text>
      <View style={[styles.groupedList, { backgroundColor: colors.card }]}>
        {zones.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Aucune zone active. Ajoutez votre domicile ou bureau ci-dessus.</Text>
        ) : (
          zones.map((zone, idx) => (
            <React.Fragment key={zone.id}>
              <View style={styles.zoneRow} testID={`exclusion-zone-item-${zone.id}`}>
                <View style={styles.zoneInfo}>
                  <Text style={[styles.zoneTitle, { color: colors.text }]}>{zone.name}</Text>
                  <Text style={[styles.zoneSub, { color: colors.textSecondary }]}>Rayon : {zone.radius} m · Filtrage local iPhone</Text>
                </View>
                <Pressable onPress={() => { triggerWarningHaptic(); onDeleteZone(zone.id); }} accessible={true} accessibilityRole="button" accessibilityLabel={`Supprimer la zone ${zone.name}`} testID={`delete-zone-${zone.id}`} style={({ pressed }) => [styles.deleteBtn, { backgroundColor: colors.dangerLight, opacity: pressed ? 0.7 : 1 }]}>
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
              {idx < zones.length - 1 && <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
            </React.Fragment>
          ))
        )}
      </View>

      <ZonePickerModal visible={isModalOpen} currentLocation={selectedCoords} initialName={zoneName} initialRadius={Number(zoneRadius) || 200} onClose={() => setIsModalOpen(false)} onConfirmZone={(picked) => { setSelectedCoords({ latitude: picked.latitude, longitude: picked.longitude }); setZoneRadius(String(picked.radius)); setLocationLabel(picked.addressLabel || picked.name); onAddZone({ name: picked.name, latitude: picked.latitude, longitude: picked.longitude, radius: picked.radius }); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 18, borderCurve: 'continuous', padding: 16, marginBottom: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  cardTitle: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  helperText: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  mapPickerTrigger: { minHeight: 54, borderRadius: 12, borderCurve: 'continuous', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  triggerTextWrap: { flex: 1 },
  triggerTitle: { fontSize: 14, fontWeight: '700' },
  triggerSub: { fontSize: 12, marginTop: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  quickChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  quickChipText: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, borderCurve: 'continuous', paddingHorizontal: 12, fontSize: 15, marginBottom: 12 },
  presetRow: { flexDirection: 'row', gap: 8, marginBottom: 12, alignItems: 'center' },
  presetChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  presetText: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  radiusInput: { flex: 1, minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 12, fontSize: 15, fontVariant: ['tabular-nums'] },
  primaryBtn: { minHeight: 46, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  mapCard: { height: 180, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', marginBottom: 20 },
  map: { flex: 1 },
  groupedList: { borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', marginBottom: 20 },
  emptyText: { padding: 16, fontSize: 13, textAlign: 'center' },
  zoneRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  zoneInfo: { flex: 1, marginRight: 10 },
  zoneTitle: { fontSize: 16, fontWeight: '500' },
  zoneSub: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  deleteBtn: { minHeight: 44, minWidth: 44, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 14 },
});
