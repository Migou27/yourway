import React, { useState, useEffect, useMemo } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import TransitStationSelectorView from './TransitStationSelectorView';
import { FRENCH_CITIES, searchTransitLines, searchSncfStations, fetchLineStationsAndGeometry, fetchExactRailRoute } from '../services/transitService';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

const MODE_FILTERS = [{ key: 'ALL', label: 'Tous' }, { key: 'RER', label: 'RER' }, { key: 'Metro', label: 'Métro' }, { key: 'Tram', label: 'Tram' }, { key: 'Train', label: 'Train' }];
const SNCF_LINE = { id: 'SNCF:TGV', code: 'SNCF', name: 'Train SNCF (TGV / TER)', mode: 'Train', color: '#0088CE', city: 'France' };

export default function TransitRoutePickerModal({ visible, onClose, onConfirmRoute }) {
  const { colors } = useTheme();
  const onPrimary = colors.onPrimary || '#FFFFFF';
  const [networkTab, setNetworkTab] = useState('urban');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [lineQuery, setLineQuery] = useState('');
  const [lines, setLines] = useState([]);
  const [loadingLines, setLoadingLines] = useState(false);
  const [selectedLine, setSelectedLine] = useState(null);
  const [stations, setStations] = useState([]); const [trackSegments, setTrackSegments] = useState([]);
  const [loadingStations, setLoadingStations] = useState(false); const [stationQuery, setStationQuery] = useState('');
  const [activeSlot, setActiveSlot] = useState('from');
  const [fromStation, setFromStation] = useState(null); const [toStation, setToStation] = useState(null);
  const [previewRoute, setPreviewRoute] = useState(null); const [durationMin, setDurationMin] = useState(null);
  const [computingRoute, setComputingRoute] = useState(false); const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!visible || networkTab !== 'urban') return undefined;
    let active = true;
    setLoadingLines(true); setLoadError('');
    const t = setTimeout(() => {
      searchTransitLines(lineQuery, modeFilter, cityFilter)
        .then((res) => { if (active) { setLines(Array.isArray(res) ? res : []); setLoadingLines(false); } })
        .catch(() => { if (active) { setLoadError('Impossible de charger les lignes.'); setLoadingLines(false); } });
    }, 150);
    return () => { active = false; clearTimeout(t); };
  }, [visible, networkTab, lineQuery, modeFilter, cityFilter]);

  useEffect(() => {
    if (!visible || networkTab !== 'sncf') return undefined;
    let active = true;
    setLoadingStations(true); setLoadError('');
    const t = setTimeout(() => {
      searchSncfStations(stationQuery)
        .then((res) => { if (active) { setStations(Array.isArray(res) ? res : []); setLoadingStations(false); } })
        .catch(() => { if (active) { setLoadError('Recherche indisponible hors connexion.'); setLoadingStations(false); } });
    }, 180);
    return () => { active = false; clearTimeout(t); };
  }, [visible, networkTab, stationQuery]);

  useEffect(() => {
    if (!fromStation || !toStation) { setPreviewRoute(null); setDurationMin(null); setComputingRoute(false); return undefined; }
    let active = true;
    setComputingRoute(true);
    fetchExactRailRoute(fromStation, toStation, networkTab === 'sncf' ? [fromStation, toStation] : stations, networkTab === 'sncf' ? [] : trackSegments, selectedLine?.mode || 'Train')
      .then((res) => { if (active) { setPreviewRoute(res || null); setDurationMin(res?.expectedDurationMin || null); setComputingRoute(false); } })
      .catch(() => { if (active) { setPreviewRoute(null); setDurationMin(null); setComputingRoute(false); } });
    return () => { active = false; };
  }, [fromStation, toStation, networkTab, stations, trackSegments, selectedLine]);

  const switchNetworkTab = (nextTab) => {
    triggerSelectionHaptic();
    setNetworkTab(nextTab); setSelectedLine(nextTab === 'sncf' ? SNCF_LINE : null);
    setFromStation(null); setToStation(null); setPreviewRoute(null); setActiveSlot('from'); setStationQuery(''); setLoadError('');
  };

  const handleSelectLine = async (line) => {
    triggerSelectionHaptic();
    setSelectedLine(line); setFromStation(null); setToStation(null); setPreviewRoute(null);
    setActiveSlot('from'); setStationQuery(''); setLoadingStations(true); setLoadError('');
    try {
      const { stations: loaded, trackSegments: segs } = await fetchLineStationsAndGeometry(line);
      setStations(Array.isArray(loaded) ? loaded : []); setTrackSegments(Array.isArray(segs) ? segs : []);
    } catch (_err) {
      setStations([]); setTrackSegments([]); setLoadError('Impossible de charger les arrêts.');
    } finally { setLoadingStations(false); }
  };

  const handlePickStation = (st) => {
    if (!st) return;
    triggerSelectionHaptic();
    if (activeSlot === 'from') {
      setFromStation(st);
      if (toStation?.id === st.id) { setToStation(null); setPreviewRoute(null); }
      setActiveSlot('to');
    } else if (fromStation?.id !== st.id) setToStation(st);
  };

  const filteredStations = useMemo(() => {
    if (networkTab === 'sncf') return stations;
    const q = stationQuery.trim().toLowerCase();
    return q ? stations.filter((s) => String(s?.name || '').toLowerCase().includes(q)) : stations;
  }, [networkTab, stations, stationQuery]);

  const handleSave = () => {
    if (!selectedLine || !fromStation || !toStation || !previewRoute) return;
    triggerSuccessHaptic();
    onConfirmRoute({
      lineId: selectedLine.id, lineCode: selectedLine.code, lineName: selectedLine.name,
      lineMode: selectedLine.mode, lineColor: selectedLine.color || colors.primary,
      fromStationName: fromStation.name, toStationName: toStation.name,
      stationCount: previewRoute.orderedStations?.length || 2, distanceKm: previewRoute.distanceKm || 0,
      expectedDurationMin: durationMin || previewRoute.expectedDurationMin || null,
      stations: previewRoute.orderedStations || [fromStation, toStation], pathCoords: previewRoute.pathCoords || [],
    });
    setSelectedLine(null); setFromStation(null); setToStation(null); setPreviewRoute(null); setNetworkTab('urban'); onClose();
  };

  const showStationPicker = networkTab === 'sncf' || Boolean(selectedLine);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.fullScreen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.separator }]}>
          <Pressable onPress={onClose} accessible={true} accessibilityRole="button" accessibilityLabel="Fermer le sélecteur de trajet" style={styles.headerBtn}><Text style={[styles.cancelText, { color: colors.textSecondary }]}>Fermer</Text></Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]} accessibilityRole="header">Ajouter un trajet</Text>
          {networkTab === 'urban' && selectedLine ? (
            <Pressable onPress={() => { setSelectedLine(null); setFromStation(null); setToStation(null); setPreviewRoute(null); }} accessible={true} accessibilityRole="button" accessibilityLabel="Revenir à la liste des lignes" style={styles.headerBtn}><Text style={[styles.changeLineText, { color: colors.primary }]}>Lignes</Text></Pressable>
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cityScrollBar} contentContainerStyle={styles.cityScroll}>
              {FRENCH_CITIES.map((c) => (
                <Pressable key={c.key} onPress={() => { triggerSelectionHaptic(); setCityFilter(c.key); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: cityFilter === c.key }} accessibilityLabel={`Filtrer par ville ${c.label}`} style={[styles.cityChip, { backgroundColor: cityFilter === c.key ? colors.primary : colors.card, borderColor: colors.separator }]}>
                  <Text style={[styles.cityChipText, { color: cityFilter === c.key ? onPrimary : colors.text }]}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.modeRow}>
              {MODE_FILTERS.map((m) => (
                <Pressable key={m.key} onPress={() => { triggerSelectionHaptic(); setModeFilter(m.key); }} accessible={true} accessibilityRole="button" accessibilityState={{ selected: modeFilter === m.key }} accessibilityLabel={`Filtrer par mode ${m.label}`} style={[styles.modeChip, { backgroundColor: modeFilter === m.key ? colors.primary : colors.surfaceSecondary }]}>
                  <Text style={[styles.modeChipText, { color: modeFilter === m.key ? onPrimary : colors.text }]}>{m.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput value={lineQuery} onChangeText={setLineQuery} placeholder="Rechercher une ligne ou une ville (RER A, Lyon...)" placeholderTextColor={colors.textMuted} accessible={true} accessibilityLabel="Rechercher une ligne ou une ville" style={[styles.searchInput, { color: colors.text }]} />
            </View>
            {Boolean(loadError) && <Text style={[styles.errText, { color: colors.danger }]}>{loadError}</Text>}
            {loadingLines ? <ActivityIndicator size="large" color={colors.primary} style={styles.loader} /> : (
              <ScrollView style={styles.flexList} contentContainerStyle={styles.listPad} keyboardShouldPersistTaps="handled">
                {lines.map((line) => (
                  <Pressable key={line.id} onPress={() => handleSelectLine(line)} accessible={true} accessibilityRole="button" accessibilityLabel={`Sélectionner la ligne ${line.name} à ${line.city || 'Paris'}`} style={[styles.lineCard, { backgroundColor: colors.card }]}>
                    <View style={[styles.lineBadge, { backgroundColor: line.color || colors.primary }]}><Text style={styles.lineBadgeText}>{line.code}</Text></View>
                    <View style={styles.lineInfo}><Text style={[styles.lineName, { color: colors.text }]}>{line.name}</Text><Text style={[styles.lineMeta, { color: colors.textSecondary }]}>{line.city || 'Paris / IDF'} · {line.mode}</Text></View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        ) : (
          <TransitStationSelectorView
            networkTab={networkTab} selectedLine={selectedLine} activeSlot={activeSlot} onSelectSlot={setActiveSlot}
            fromStation={fromStation} toStation={toStation} onSwapStations={() => { setFromStation(toStation); setToStation(fromStation); }}
            stationQuery={stationQuery} onChangeStationQuery={setStationQuery} loadingStations={loadingStations}
            filteredStations={filteredStations} onPickStation={handlePickStation} computingRoute={computingRoute} previewRoute={previewRoute}
            durationMin={durationMin} onAdjustDuration={(delta) => setDurationMin((prev) => Math.max(2, Math.min(360, (prev || previewRoute?.expectedDurationMin || 20) + delta)))} onSave={handleSave}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerBtn: { minWidth: 68, minHeight: 44, justifyContent: 'center' }, cancelText: { fontSize: 16, fontWeight: '500' }, changeLineText: { fontSize: 16, fontWeight: '600', textAlign: 'right' }, headerTitle: { ...typography.title, fontSize: 18, lineHeight: 24 },
  topTabsWrap: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth }, segmentedBar: { flexDirection: 'row', borderRadius: 12, borderCurve: 'continuous', padding: 3 },
  segTab: { flex: 1, minHeight: 44, borderRadius: 10, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, segTabText: { fontSize: 13, fontWeight: '700' },
  body: { flex: 1, paddingHorizontal: 16, paddingTop: 12 }, cityScrollBar: { flexGrow: 0, flexShrink: 0, height: 48, marginBottom: 8 }, cityScroll: { gap: 8, alignItems: 'center', paddingRight: 8 },
  cityChip: { height: 40, paddingHorizontal: 14, borderRadius: 20, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center', alignItems: 'center' }, cityChipText: { fontSize: 13, fontWeight: '600' },
  modeRow: { flexDirection: 'row', gap: 6, marginBottom: 10 }, modeChip: { flex: 1, height: 40, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' }, modeChipText: { fontSize: 12, fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 46, borderRadius: 14, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 }, errText: { fontSize: 13, fontWeight: '600', marginBottom: 8 }, loader: { marginVertical: 32 },
  flexList: { flex: 1 }, listPad: { paddingBottom: 24, gap: 8 }, lineCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16, borderCurve: 'continuous', gap: 12 },
  lineBadge: { minWidth: 46, height: 32, borderRadius: 9, borderCurve: 'continuous', paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  lineBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, lineInfo: { flex: 1 }, lineName: { fontSize: 16, fontWeight: '700' }, lineMeta: { fontSize: 12, marginTop: 2 },
});
