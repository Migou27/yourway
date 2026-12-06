import React, { useState, useEffect, useMemo } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import TransitStationSelectorView from './TransitStationSelectorView';
import {
  FRENCH_CITIES, searchTransitLines, searchSncfStations, fetchLineStationsAndGeometry, fetchExactRailRoute,
} from '../services/transitService';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

const MODE_FILTERS = [
  { key: 'ALL', label: 'Tous' }, { key: 'RER', label: 'RER' }, { key: 'Metro', label: 'Métro' },
  { key: 'Tram', label: 'Tram' }, { key: 'Train', label: 'Train' },
];
const SNCF_LINE = {
  id: 'SNCF:TGV', code: 'SNCF', name: 'Train SNCF (TGV / TER)', mode: 'Train', color: '#0088CE', city: 'France',
};

export default function TransitRoutePickerModal({ visible, onClose, onConfirmRoute }) {
  const { colors } = useTheme();
  const [networkTab, setNetworkTab] = useState('urban');
  const [cityFilter, setCityFilter] = useState('ALL');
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
  const [previewRoute, setPreviewRoute] = useState(null);
  const [computingRoute, setComputingRoute] = useState(false);

  useEffect(() => {
    if (!visible || networkTab !== 'urban') return undefined;
    let active = true;
    setLoadingLines(true);
    const timer = setTimeout(() => {
      searchTransitLines(lineQuery, modeFilter, cityFilter).then((res) => { if (active) { setLines(res); setLoadingLines(false); } });
    }, 150);
    return () => { active = false; clearTimeout(timer); };
  }, [visible, networkTab, lineQuery, modeFilter, cityFilter]);
  useEffect(() => {
    if (!visible || networkTab !== 'sncf') return undefined;
    let active = true;
    setLoadingStations(true);
    const timer = setTimeout(() => {
      searchSncfStations(stationQuery).then((res) => { if (active) { setStations(res); setLoadingStations(false); } });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [visible, networkTab, stationQuery]);
  useEffect(() => {
    if (!fromStation || !toStation) { setPreviewRoute(null); return undefined; }
    let active = true;
    setComputingRoute(true);
    const pool = networkTab === 'sncf' ? [fromStation, toStation] : stations;
    const segs = networkTab === 'sncf' ? [] : trackSegments;
    fetchExactRailRoute(fromStation, toStation, pool, segs).then((res) => { if (active) { setPreviewRoute(res); setComputingRoute(false); } });
    return () => { active = false; };
  }, [fromStation, toStation, networkTab, stations, trackSegments]);

  const switchNetworkTab = (nextTab) => {
    triggerSelectionHaptic();
    setNetworkTab(nextTab); setSelectedLine(nextTab === 'sncf' ? SNCF_LINE : null);
    setFromStation(null); setToStation(null); setActiveSlot('from'); setStationQuery('');
  };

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
      setFromStation(st); if (toStation?.id === st.id) setToStation(null); setActiveSlot('to');
    } else if (fromStation?.id !== st.id) setToStation(st);
  };

  const filteredStations = useMemo(() => {
    if (networkTab === 'sncf') return stations;
    const q = stationQuery.trim().toLowerCase();
    return q ? stations.filter((s) => s.name.toLowerCase().includes(q)) : stations;
  }, [networkTab, stations, stationQuery]);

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
    setSelectedLine(null); setNetworkTab('urban'); onClose();
  };
  const showStationPicker = networkTab === 'sncf' || Boolean(selectedLine);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.fullScreen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.separator }]}>
          <Pressable onPress={onClose} accessible={true} accessibilityRole="button" accessibilityLabel="Fermer le sélecteur de trajet" style={styles.headerBtn}><Text style={[styles.cancelText, { color: colors.textSecondary }]}>Fermer</Text></Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]} accessibilityRole="header">Ajouter un trajet favori</Text>
          {networkTab === 'urban' && selectedLine ? (
            <Pressable onPress={() => setSelectedLine(null)} accessible={true} accessibilityRole="button" accessibilityLabel="Revenir à la liste des lignes" style={styles.headerBtn}><Text style={[styles.changeLineText, { color: colors.primary }]}>Lignes</Text></Pressable>
          ) : <View style={styles.headerBtn} />}
        </View>
        <View style={[styles.topTabsWrap, { backgroundColor: colors.card, borderBottomColor: colors.separator }]}>
          <View style={[styles.segmentedBar, { backgroundColor: colors.surfaceSecondary }]} accessibilityRole="tablist">
            <Pressable onPress={() => switchNetworkTab('urban')} accessible={true} accessibilityRole="button" accessibilityState={{ selected: networkTab === 'urban' }} accessibilityLabel="Réseaux urbains Métros, RER et Trams" style={[styles.segTab, networkTab === 'urban' && { backgroundColor: colors.card }]}>
              <Ionicons name="subway-outline" size={16} color={networkTab === 'urban' ? colors.primary : colors.textSecondary} />
              <Text style={[styles.segTabText, { color: networkTab === 'urban' ? colors.primary : colors.textSecondary }]}>Métros, RER & Trams</Text>
            </Pressable>
            <Pressable onPress={() => switchNetworkTab('sncf')} accessible={true} accessibilityRole="button" accessibilityState={{ selected: networkTab === 'sncf' }} accessibilityLabel="Grandes Lignes SNCF TGV et TER" style={[styles.segTab, networkTab === 'sncf' && { backgroundColor: colors.card }]}>
              <Ionicons name="train-outline" size={16} color={networkTab === 'sncf' ? colors.primary : colors.textSecondary} />
              <Text style={[styles.segTabText, { color: networkTab === 'sncf' ? colors.primary : colors.textSecondary }]}>Grandes Lignes SNCF</Text>
            </Pressable>
          </View>
        </View>
        {!showStationPicker ? (
          <View style={styles.body}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cityScroll}>
              {FRENCH_CITIES.map((c) => (
                <Pressable key={c.key} onPress={() => { triggerSelectionHaptic(); setCityFilter(c.key); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: cityFilter === c.key }} accessibilityLabel={`Filtrer par ville ${c.label}`} style={[styles.cityChip, { backgroundColor: cityFilter === c.key ? colors.primary : colors.card, borderColor: colors.separator }]}>
                  <Text style={[styles.cityChipText, { color: cityFilter === c.key ? '#FFFFFF' : colors.text }]}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.modeRow}>
              {MODE_FILTERS.map((m) => (
                <Pressable key={m.key} onPress={() => { triggerSelectionHaptic(); setModeFilter(m.key); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: modeFilter === m.key }} accessibilityLabel={`Filtrer par mode ${m.label}`} style={[styles.modeChip, { backgroundColor: modeFilter === m.key ? colors.primary : colors.surfaceSecondary }]}>
                  <Text style={[styles.modeChipText, { color: modeFilter === m.key ? '#FFFFFF' : colors.text }]}>{m.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput value={lineQuery} onChangeText={setLineQuery} placeholder="Rechercher une ligne ou une ville (ex: RER A, Lyon, Tram B...)" placeholderTextColor={colors.textMuted} accessible={true} accessibilityLabel="Rechercher une ligne ou une ville" style={[styles.searchInput, { color: colors.text }]} />
            </View>
            {loadingLines ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : (
              <ScrollView style={styles.flexList} contentContainerStyle={styles.listPad} keyboardShouldPersistTaps="handled">
                {lines.map((line) => (
                  <Pressable key={line.id} onPress={() => handleSelectLine(line)} accessible={true} accessibilityRole="button" accessibilityLabel={`Sélectionner la ligne ${line.name} à ${line.city || 'Paris'}`} style={[styles.lineCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
                    <View style={[styles.lineBadge, { backgroundColor: line.color || colors.primary }]}><Text style={styles.lineBadgeText}>{line.code}</Text></View>
                    <View style={styles.lineInfo}>
                      <Text style={[styles.lineName, { color: colors.text }]}>{line.name}</Text>
                      <Text style={[styles.lineMeta, { color: colors.textSecondary }]}>{line.city || 'Paris / IDF'} · {line.mode}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        ) : (
          <TransitStationSelectorView
            networkTab={networkTab} selectedLine={selectedLine} activeSlot={activeSlot} onSelectSlot={setActiveSlot}
            fromStation={fromStation} toStation={toStation}
            onSwapStations={() => { setFromStation(toStation); setToStation(fromStation); }}
            stationQuery={stationQuery} onChangeStationQuery={setStationQuery}
            loadingStations={loadingStations} filteredStations={filteredStations} onPickStation={handlePickStation}
            computingRoute={computingRoute} previewRoute={previewRoute} onSave={handleSave}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  headerBtn: { minWidth: 68, minHeight: 44, justifyContent: 'center' },
  cancelText: { fontSize: 16, fontWeight: '500' }, changeLineText: { fontSize: 16, fontWeight: '600', textAlign: 'right' }, headerTitle: { fontSize: 18, fontWeight: '700' },
  topTabsWrap: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  segmentedBar: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segTab: { flex: 1, minHeight: 44, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  segTabText: { fontSize: 13, fontWeight: '700' }, body: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  cityScroll: { gap: 8, paddingBottom: 10 },
  cityChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' },
  cityChipText: { fontSize: 13, fontWeight: '600' }, modeRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  modeChip: { flex: 1, minHeight: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' }, modeChipText: { fontSize: 12, fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 46, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 }, loader: { marginVertical: 32 },
  flexList: { flex: 1 }, listPad: { paddingBottom: 24, gap: 8 },
  lineCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, gap: 12 },
  lineBadge: { minWidth: 46, height: 32, borderRadius: 9, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  lineBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, lineInfo: { flex: 1 },
  lineName: { fontSize: 16, fontWeight: '700' }, lineMeta: { fontSize: 12, marginTop: 2 },
});
