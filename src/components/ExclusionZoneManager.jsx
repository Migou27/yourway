import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { spacing, radius, typography } from '../theme/tokens';
import ZonePickerModal from './ZonePickerModal';
import { triggerSelectionHaptic, triggerMediumHaptic, triggerWarningHaptic } from '../utils/haptics';

const RADIUS_PRESETS = [100, 200, 500];

export default function ExclusionZoneManager({ zones = [], currentLocation, onAddZone, onDeleteZone }) {
  const { colors, isDark } = useTheme();
  const onPrimary = colors.onPrimary || '#FFFFFF';
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState('200');
  const [selectedCoords, setSelectedCoords] = useState(currentLocation);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showQuickForm, setShowQuickForm] = useState(false);
  const mapRef = useRef(null);
  const hasManualSelectionRef = useRef(false);

  useEffect(() => {
    if (!currentLocation || hasManualSelectionRef.current || isModalOpen) return;
    setSelectedCoords(currentLocation);
    if (mapRef.current && typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion({ ...currentLocation, latitudeDelta: 0.025, longitudeDelta: 0.025 }, 200);
    }
  }, [currentLocation?.latitude, currentLocation?.longitude, isModalOpen]);

  const handleCreateQuick = () => {
    triggerMediumHaptic();
    const parsedRadius = Number(zoneRadius) || 200;
    onAddZone({
      name: zoneName.trim() || `Zone privée (${parsedRadius} m)`,
      latitude: selectedCoords.latitude,
      longitude: selectedCoords.longitude,
      radius: parsedRadius,
    });
    hasManualSelectionRef.current = false;
    setZoneName('');
    setZoneRadius('200');
    setShowQuickForm(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => { triggerSelectionHaptic(); setIsModalOpen(true); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel="Ajouter une zone privée sur la carte ou par adresse"
        testID="open-zone-picker-modal-button"
        style={({ pressed }) => [styles.primaryCta, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        <Ionicons name="add-circle-outline" size={20} color={onPrimary} />
        <Text style={[styles.primaryCtaText, { color: onPrimary }]}>Ajouter une zone privée</Text>
      </Pressable>

      <Pressable
        onPress={() => { triggerSelectionHaptic(); setShowQuickForm((v) => !v); }}
        accessible={true} accessibilityRole="button"
        accessibilityLabel="Ouvrir l'ajout rapide sur ma position actuelle"
        testID="toggle-quick-zone-form"
        style={styles.quickToggleBtn}
      >
        <Ionicons name={showQuickForm ? 'chevron-up' : 'locate-outline'} size={15} color={colors.primary} />
        <Text style={[styles.quickToggleText, { color: colors.primary }]}>
          {showQuickForm ? 'Masquer l’ajout rapide' : 'Ou exclure ma position actuelle'}
        </Text>
      </Pressable>

      {showQuickForm && (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
            value={zoneName} onChangeText={setZoneName}
            placeholder="Nom du lieu (ex: Domicile, Travail...)" placeholderTextColor={colors.textMuted}
            accessible={true} accessibilityLabel="Nom de la zone de non-suivi" testID="zone-name-input"
          />
          <View style={styles.presetRow}>
            {RADIUS_PRESETS.map((preset) => {
              const selected = Number(zoneRadius) === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => { triggerSelectionHaptic(); setZoneRadius(String(preset)); }}
                  accessible={true} accessibilityRole="button" accessibilityLabel={`Rayon ${preset} mètres`} testID={`radius-preset-${preset}`}
                  style={[styles.presetChip, { backgroundColor: selected ? colors.primary : colors.background, borderColor: selected ? colors.primary : colors.separator }]}
                >
                  <Text style={[styles.presetText, { color: selected ? onPrimary : colors.text }]}>{preset} m</Text>
                </Pressable>
              );
            })}
            <TextInput
              style={[styles.radiusInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]}
              value={zoneRadius} onChangeText={setZoneRadius} keyboardType="numeric"
              placeholder="200" placeholderTextColor={colors.textMuted}
              accessible={true} accessibilityLabel="Rayon de la zone en mètres" testID="zone-radius-input"
            />
          </View>
          <Pressable
            onPress={handleCreateQuick}
            accessible={true} accessibilityRole="button" accessibilityLabel="Enregistrer la zone sur ma position actuelle" testID="add-zone-button"
            style={({ pressed }) => [styles.secondarySaveBtn, { backgroundColor: colors.primaryLight, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.secondarySaveText, { color: colors.primary }]}>Enregistrer ici ({Number(zoneRadius) || 200} m)</Text>
          </Pressable>
        </View>
      )}

      <View style={[styles.mapCard, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
        <MapView
          ref={mapRef} style={styles.map} showsUserLocation={true} userInterfaceStyle={isDark ? 'dark' : 'light'}
          initialRegion={{ latitude: currentLocation.latitude, longitude: currentLocation.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
        >
          {zones.map((zone) => (
            <React.Fragment key={zone.id}>
              <Marker coordinate={{ latitude: zone.latitude, longitude: zone.longitude }} title={zone.name} pinColor={colors.danger} />
              <Circle center={{ latitude: zone.latitude, longitude: zone.longitude }} radius={Number(zone.radius) || 200} fillColor={colors.exclusionFill} strokeColor={colors.exclusionStroke} strokeWidth={2} />
            </React.Fragment>
          ))}
        </MapView>
      </View>

      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">ZONES ACTIVES ({zones.length})</Text>
      <View style={[styles.groupedList, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
        {zones.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Aucune zone privée pour le moment. Touchez « Ajouter une zone privée » ci-dessus.</Text>
        ) : (
          zones.map((zone, idx) => (
            <React.Fragment key={zone.id}>
              <View style={styles.zoneRow} testID={`exclusion-zone-item-${zone.id}`}>
                <View style={[styles.zoneBadge, { backgroundColor: colors.dangerLight }]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={colors.danger} />
                </View>
                <View style={styles.zoneInfo}>
                  <Text style={[styles.zoneTitle, { color: colors.text }]}>{zone.name}</Text>
                  <Text style={[styles.zoneSub, { color: colors.textSecondary }]}>Rayon de {zone.radius} m · Pause automatique</Text>
                </View>
                <Pressable
                  onPress={() => { triggerWarningHaptic(); onDeleteZone(zone.id); }}
                  accessible={true} accessibilityRole="button" accessibilityLabel={`Supprimer la zone ${zone.name}`} testID={`delete-zone-${zone.id}`}
                  style={({ pressed }) => [styles.deleteBtn, { backgroundColor: colors.dangerLight, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
              {idx < zones.length - 1 && <View style={[styles.separator, { backgroundColor: colors.separator }]} />}
            </React.Fragment>
          ))
        )}
      </View>

      <ZonePickerModal
        visible={isModalOpen} currentLocation={selectedCoords} initialName={zoneName} initialRadius={Number(zoneRadius) || 200}
        onClose={() => setIsModalOpen(false)}
        onConfirmZone={(picked) => {
          hasManualSelectionRef.current = true;
          setSelectedCoords({ latitude: picked.latitude, longitude: picked.longitude });
          onAddZone({ name: picked.name, latitude: picked.latitude, longitude: picked.longitude, radius: picked.radius });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  primaryCta: { minHeight: 50, borderRadius: radius.md, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  primaryCtaText: { fontSize: 16, fontWeight: '700' },
  quickToggleBtn: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: spacing.sm },
  quickToggleText: { fontSize: 13, fontWeight: '600' },
  card: { borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, padding: spacing.lg, marginBottom: spacing.lg, gap: spacing.md },
  input: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, borderCurve: 'continuous', paddingHorizontal: spacing.md, fontSize: 15 },
  presetRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  presetChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.sm, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  presetText: { fontSize: 14, fontWeight: '600', ...typography.tabular },
  radiusInput: { flex: 1, minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, paddingHorizontal: spacing.md, fontSize: 15, ...typography.tabular },
  secondarySaveBtn: { minHeight: 44, borderRadius: radius.sm, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  secondarySaveText: { fontSize: 15, fontWeight: '700', ...typography.tabular },
  mapCard: { height: 190, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden', marginBottom: spacing.xl },
  map: { flex: 1 },
  sectionHeader: { ...typography.sectionHeader, marginBottom: spacing.sm, marginLeft: spacing.xs },
  groupedList: { borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden', marginBottom: spacing.xl },
  emptyText: { padding: spacing.lg, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  zoneRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: spacing.sm, gap: spacing.md },
  zoneBadge: { width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  zoneInfo: { flex: 1 },
  zoneTitle: { fontSize: 16, fontWeight: '600' },
  zoneSub: { fontSize: 12, marginTop: 2, ...typography.tabular },
  deleteBtn: { minHeight: 44, minWidth: 44, borderRadius: radius.sm, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 62 },
});
