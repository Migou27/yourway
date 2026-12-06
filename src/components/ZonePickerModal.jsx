import React, { useState, useRef, useEffect } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import { searchFrenchAddresses } from '../services/addressService';
import { triggerSelectionHaptic, triggerMediumHaptic, triggerSuccessHaptic } from '../utils/haptics';

const RADIUS_OPTIONS = [100, 200, 500, 1000];
const QUICK_LABELS = ['Domicile', 'Travail', 'Campus', 'Cabinet médical'];

export default function ZonePickerModal({ visible, currentLocation, initialName = '', initialRadius = 200, onClose, onConfirmZone }) {
  const { colors, isDark } = useTheme();
  const mapRef = useRef(null);
  const wasVisibleRef = useRef(false);
  const [name, setName] = useState(initialName);
  const [radius, setRadius] = useState(Number(initialRadius) || 200);
  const [coords, setCoords] = useState(currentLocation || { latitude: 48.8566, longitude: 2.3522 });
  const [addressLabel, setAddressLabel] = useState('Position actuelle (200 m autour par défaut)');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const justOpened = visible && !wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (!justOpened) return;
    setName(initialName || '');
    setRadius(Number(initialRadius) || 200);
    if (currentLocation?.latitude) setCoords(currentLocation);
    setAddressLabel('Position actuelle (200 m autour par défaut)');
    setSuggestions([]);
    setSearchQuery('');
  }, [visible, initialName, initialRadius, currentLocation]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) { setSuggestions([]); return undefined; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const results = await searchFrenchAddresses(q, 4);
      if (!cancelled) { setSuggestions(results); setIsSearching(false); }
    }, 280);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery]);

  const moveCameraTo = (nextCoords) => {
    setCoords(nextCoords);
    if (mapRef.current && typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion({ ...nextCoords, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 280);
    }
  };

  const handleMapTap = (evt) => {
    const c = evt?.nativeEvent?.coordinate;
    if (c && typeof c.latitude === 'number') {
      triggerMediumHaptic();
      moveCameraTo(c);
      setAddressLabel(`Point sur carte (${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)})`);
    }
  };

  const handleSelectSuggestion = (item) => {
    triggerSelectionHaptic();
    moveCameraTo({ latitude: item.latitude, longitude: item.longitude });
    setAddressLabel(item.label);
    if (!name.trim()) setName(item.city || item.label);
    setSuggestions([]);
    setSearchQuery(item.label);
  };

  const handleConfirm = () => {
    triggerSuccessHaptic();
    const cleanRadius = Number(radius) || 200;
    onConfirmZone({
      name: name.trim() || addressLabel.split(',')[0] || `Zone (${cleanRadius}m)`,
      latitude: coords.latitude,
      longitude: coords.longitude,
      radius: cleanRadius,
      addressLabel,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.topBar, { borderBottomColor: colors.separator }]}>
          <Pressable onPress={onClose} accessible={true} accessibilityRole="button" accessibilityLabel="Annuler" style={styles.headerBtn}>
            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Annuler</Text>
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]} accessibilityRole="header">Définir une zone</Text>
          <Pressable onPress={handleConfirm} accessible={true} accessibilityRole="button" accessibilityLabel="Ajouter cette zone" style={styles.headerBtn}>
            <Text style={[styles.doneText, { color: colors.primary }]}>Ajouter</Text>
          </Pressable>
        </View>

        <View style={styles.searchSection}>
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.separator }]}>
            <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Rechercher une adresse ou une ville..."
              placeholderTextColor={colors.textMuted}
              accessible={true}
              accessibilityLabel="Rechercher une adresse ou une commune en France"
              testID="zone-modal-search-input"
            />
            {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
            {Boolean(searchQuery) && (
              <Pressable onPress={() => { setSearchQuery(''); setSuggestions([]); }} accessible={true} accessibilityRole="button" accessibilityLabel="Effacer la recherche">
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            )}
          </View>
          {suggestions.length > 0 && (
            <View style={[styles.suggestionsCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              {suggestions.map((item) => (
                <Pressable key={item.id} onPress={() => handleSelectSuggestion(item)} accessible={true} accessibilityRole="button" accessibilityLabel={`Sélectionner l'adresse ${item.label}`} style={[styles.suggestionRow, { borderBottomColor: colors.separator }]}>
                  <Ionicons name="location-outline" size={17} color={colors.primary} />
                  <Text style={[styles.suggestionText, { color: colors.text }]} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.mapContainer}>
          <MapView ref={mapRef} style={styles.map} showsUserLocation={true} userInterfaceStyle={isDark ? 'dark' : 'light'} onPress={handleMapTap} initialRegion={{ latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }}>
            <Marker coordinate={coords} title={name || 'Centre de la zone'} pinColor={colors.primary} />
            <Circle center={coords} radius={Number(radius) || 200} fillColor={colors.exclusionFill} strokeColor={colors.exclusionStroke} strokeWidth={2.5} />
          </MapView>
          <View style={[styles.mapHintPill, { backgroundColor: isDark ? 'rgba(28,28,30,0.88)' : 'rgba(255,255,255,0.92)' }]}>
            <Ionicons name="hand-left-outline" size={14} color={colors.primary} />
            <Text style={[styles.mapHintText, { color: colors.text }]}>Touchez la carte pour placer votre zone privée ({radius} m)</Text>
          </View>
        </View>

        <View style={[styles.bottomSheet, { backgroundColor: colors.card, borderTopColor: colors.separator }]}>
          <View style={styles.chipsRow}>
            {QUICK_LABELS.map((lbl) => (
              <Pressable key={lbl} onPress={() => { triggerSelectionHaptic(); setName(lbl); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: name === lbl }} accessibilityLabel={`Choisir le libellé ${lbl}`} style={[styles.chip, { backgroundColor: name === lbl ? colors.primary : colors.background, borderColor: colors.separator }]}>
                <Text style={[styles.chipText, { color: name === lbl ? '#FFFFFF' : colors.text }]}>{lbl}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput style={[styles.nameInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.separator }]} value={name} onChangeText={setName} placeholder="Nom de la zone (ex: Domicile, Bureau...)" placeholderTextColor={colors.textMuted} accessible={true} accessibilityLabel="Nom de la zone d'exclusion" testID="zone-modal-name-input" />
          <View style={styles.radiusRow}>
            {RADIUS_OPTIONS.map((r) => (
              <Pressable key={r} onPress={() => { triggerSelectionHaptic(); setRadius(r); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: radius === r }} accessibilityLabel={`Rayon de ${r} mètres`} style={[styles.radiusBtn, { backgroundColor: radius === r ? colors.primary : colors.background, borderColor: colors.separator }]}>
                <Text style={[styles.radiusText, { color: radius === r ? '#FFFFFF' : colors.text }]}>{r} m</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleConfirm} accessible={true} accessibilityRole="button" accessibilityLabel={`Enregistrer la zone avec un rayon de ${radius} mètres`} style={[styles.confirmBtn, { backgroundColor: colors.primary }]}>
            <Text style={styles.confirmBtnText}>Enregistrer la zone ({radius} m autour)</Text>
          </Pressable>
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  headerBtn: { minHeight: 44, minWidth: 64, justifyContent: 'center' },
  headerTitle: { ...typography.title, fontSize: 18, lineHeight: 24 },
  cancelText: { fontSize: 16 },
  doneText: { fontSize: 16, fontWeight: '700', textAlign: 'right' },
  searchSection: { paddingHorizontal: 14, paddingVertical: 10, zIndex: 20 },
  searchBox: { minHeight: 44, borderRadius: 12, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, fontSize: 15 },
  suggestionsCard: { marginTop: 6, borderRadius: 12, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  suggestionRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  suggestionText: { flex: 1, fontSize: 14 },
  mapContainer: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  mapHintPill: { position: 'absolute', bottom: 12, left: 14, right: 14, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  mapHintText: { fontSize: 12, fontWeight: '600' },
  bottomSheet: { padding: 14, borderTopWidth: StyleSheet.hairlineWidth, gap: 10 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  chipText: { fontSize: 13, fontWeight: '600' },
  nameInput: { minHeight: 44, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, fontSize: 15 },
  radiusRow: { flexDirection: 'row', gap: 8 },
  radiusBtn: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  radiusText: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  confirmBtn: { minHeight: 48, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
