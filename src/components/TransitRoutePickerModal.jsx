import React, { useState, useEffect, useMemo } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { searchTransitLines, fetchLineStationsAndGeometry, buildRouteBetweenStations } from '../services/transitService';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

const MODE_FILTERS = [
  { key: 'ALL', label: 'Tous' }, { key: 'RER', label: 'RER' }, { key: 'Metro', label: 'Métro' },
  { key: 'Train', label: 'Train' }, { key: 'Tram', label: 'Tram' },
];

export default function TransitRoutePickerModal({ visible, onClose, onConfirmRoute }) {
  const { colors } = useTheme();
  const [modeFilter, setModeFilter] = useState('ALL');
  const [lineQuery, setLineQuery] = useState('');
  const [lines, setLines] = useState([]);
  const [loadingLines, setLoadingLines] = useState(false);
  const [selectedLine, setSelectedLine] = useState(null);
  const [stations, setStations] = useState([]);
  const [trackSegments, setTrackSegments] = useState([]);
  const [loadingStations, setLoadingStations] = useState(false);
  const [stationQuery, setStationQuery] = useState('');
  const [activeSlot, setActiveSlot] = useState('from');
  const [fromStation, setFromStation] = useState(null);
  const [toStation, setToStation] = useState(null);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    setLoadingLines(true);
    const timer = setTimeout(() => {
      searchTransitLines(lineQuery, modeFilter).then((res) => { if (active) { setLines(res); setLoadingLines(false); } });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [visible, lineQuery, modeFilter]);

  const handleSelectLine = async (line) => {
    triggerSelectionHaptic();
    setSelectedLine(line); setFromStation(null); setToStation(null);
    setActiveSlot('from'); setStationQuery(''); setLoadingStations(true);
    const { stations: loaded, trackSegments: segs } = await fetchLineStationsAndGeometry(line);
    setStations(loaded); setTrackSegments(segs || []); setLoadingStations(false);
  };

  const handlePickStation = (st) => {
    triggerSelectionHaptic();
    if (activeSlot === 'from') {
      setFromStation(st);
      if (toStation?.id === st.id) setToStation(null);
      setActiveSlot('to');
    } else if (fromStation?.id !== st.id) setToStation(st);
  };

  const filteredStations = useMemo(() => {
    const q = stationQuery.trim().toLowerCase();
    return q ? stations.filter((s) => s.name.toLowerCase().includes(q)) : stations;
  }, [stations, stationQuery]);

  const previewRoute = useMemo(
    () => (fromStation && toStation ? buildRouteBetweenStations(stations, fromStation, toStation, trackSegments) : null),
    [stations, fromStation, toStation, trackSegments]
  );

  const handleSave = () => {
    if (!selectedLine || !fromStation || !toStation || !previewRoute) return;
    triggerSuccessHaptic();
    onConfirmRoute({
      lineId: selectedLine.id, lineCode: selectedLine.code, lineName: selectedLine.name,
      lineMode: selectedLine.mode, lineColor: selectedLine.color || '#007AFF',
      fromStationName: fromStation.name, toStationName: toStation.name,
      stationCount: previewRoute.orderedStations.length, distanceKm: previewRoute.distanceKm,
      stations: previewRoute.orderedStations, pathCoords: previewRoute.pathCoords,
    });
    setSelectedLine(null); onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={[styles.header, { borderBottomColor: colors.separator }]}>
            <Pressable onPress={onClose} style={styles.headerBtn}><Text style={[styles.cancelText, { color: colors.textSecondary }]}>Fermer</Text></Pressable>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{selectedLine ? selectedLine.name : 'Nouveau trajet favori'}</Text>
            {selectedLine ? (
              <Pressable onPress={() => setSelectedLine(null)} style={styles.headerBtn}><Text style={[styles.changeLineText, { color: colors.primary }]}>Lignes</Text></Pressable>
            ) : <View style={styles.headerBtn} />}
          </View>

          {!selectedLine ? (
            <View style={styles.body}>
              <Text style={[styles.stepLabel, { color: colors.textSecondary }]}>1. Choisissez votre ligne (API Open Data IDFM)</Text>
              <View style={styles.modeRow}>
                {MODE_FILTERS.map((m) => (
                  <Pressable key={m.key} onPress={() => { triggerSelectionHaptic(); setModeFilter(m.key); }} style={[styles.modeChip, { backgroundColor: modeFilter === m.key ? colors.primary : colors.surfaceSecondary }]}>
                    <Text style={[styles.modeChipText, { color: modeFilter === m.key ? '#FFFFFF' : colors.text }]}>{m.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[styles.searchBox, { backgroundColor: colors.surfaceSecondary, borderColor: colors.separator }]}>
                <Ionicons name="search-outline" size={17} color={colors.textMuted} />
                <TextInput value={lineQuery} onChangeText={setLineQuery} placeholder="Rechercher une ligne (ex: RER A, 14, L, T2...)" placeholderTextColor={colors.textMuted} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              {loadingLines ? <ActivityIndicator size="small" color={colors.primary} style={styles.loader} /> : (
                <ScrollView style={styles.listScroll} keyboardShouldPersistTaps="handled">
                  {lines.map((line) => (
                    <Pressable key={line.id} onPress={() => handleSelectLine(line)} style={[styles.lineRow, { borderBottomColor: colors.separator }]}>
                      <View style={[styles.lineBadge, { backgroundColor: line.color || colors.primary }]}><Text style={styles.lineBadgeText}>{line.code}</Text></View>
                      <View style={styles.lineInfo}>
                        <Text style={[styles.lineName, { color: colors.text }]}>{line.name}</Text>
                        <Text style={[styles.lineMode, { color: colors.textSecondary }]}>{line.mode}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>
          ) : (
            <View style={styles.body}>
              <View style={styles.slotsRow}>
                <Pressable onPress={() => setActiveSlot('from')} style={[styles.slotCard, { backgroundColor: colors.surfaceSecondary, borderColor: activeSlot === 'from' ? colors.primary : colors.separator }]}>
                  <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>Station de départ</Text>
                  <Text style={[styles.slotValue, { color: fromStation ? colors.text : colors.primary }]} numberOfLines={1}>{fromStation ? fromStation.name : 'Sélectionner...'}</Text>
                </Pressable>
                <Pressable onPress={() => setActiveSlot('to')} style={[styles.slotCard, { backgroundColor: colors.surfaceSecondary, borderColor: activeSlot === 'to' ? colors.primary : colors.separator }]}>
                  <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>Station d’arrivée</Text>
                  <Text style={[styles.slotValue, { color: toStation ? colors.text : colors.primary }]} numberOfLines={1}>{toStation ? toStation.name : 'Sélectionner...'}</Text>
                </Pressable>
              </View>
              <View style={[styles.searchBox, { backgroundColor: colors.surfaceSecondary, borderColor: colors.separator }]}>
                <Ionicons name="location-outline" size={17} color={colors.textMuted} />
                <TextInput value={stationQuery} onChangeText={setStationQuery} placeholder={`Filtrer les stations (${selectedLine.name})...`} placeholderTextColor={colors.textMuted} style={[styles.searchInput, { color: colors.text }]} />
              </View>
              {loadingStations ? <ActivityIndicator size="small" color={colors.primary} style={styles.loader} /> : (
                <ScrollView style={styles.listScroll} keyboardShouldPersistTaps="handled">
                  {filteredStations.map((st) => {
                    const isFrom = fromStation?.id === st.id;
                    const isTo = toStation?.id === st.id;
                    const accent = selectedLine.color || colors.primary;
                    return (
                      <Pressable key={st.id} onPress={() => handlePickStation(st)} style={[styles.stationRow, { borderBottomColor: colors.separator }]}>
                        <View style={[styles.stationDot, { borderColor: accent, backgroundColor: isFrom || isTo ? accent : '#FFFFFF' }]} />
                        <Text style={[styles.stationName, { color: colors.text, fontWeight: isFrom || isTo ? '700' : '500' }]}>{st.name}</Text>
                        {isFrom && <Text style={[styles.tagPill, { backgroundColor: colors.primaryLight, color: colors.primary }]}>Départ</Text>}
                        {isTo && <Text style={[styles.tagPill, { backgroundColor: colors.successLight, color: colors.success }]}>Arrivée</Text>}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
              {previewRoute && (
                <Pressable onPress={handleSave} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                  <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Enregistrer ({previewRoute.orderedStations.length} arrêts · {previewRoute.distanceKm} km)</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: StyleSheet.hairlineWidth, maxHeight: '86%', paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerBtn: { minWidth: 64, minHeight: 36, justifyContent: 'center' },
  cancelText: { fontSize: 15 },
  changeLineText: { fontSize: 15, fontWeight: '600', textAlign: 'right' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  body: { paddingHorizontal: 16, paddingTop: 12 },
  stepLabel: { fontSize: 13, marginBottom: 10 },
  modeRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  modeChip: { flex: 1, minHeight: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  modeChipText: { fontSize: 12, fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 42, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  loader: { marginVertical: 24 },
  listScroll: { maxHeight: 310 },
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  lineBadge: { minWidth: 42, height: 28, borderRadius: 8, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  lineBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  lineInfo: { flex: 1 },
  lineName: { fontSize: 15, fontWeight: '600' },
  lineMode: { fontSize: 12, marginTop: 1 },
  slotsRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  slotCard: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1.5 },
  slotTitle: { fontSize: 11, marginBottom: 2 },
  slotValue: { fontSize: 14, fontWeight: '700' },
  stationRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  stationDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2.5 },
  stationName: { flex: 1, fontSize: 14 },
  tagPill: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  saveBtn: { marginTop: 12, minHeight: 48, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
