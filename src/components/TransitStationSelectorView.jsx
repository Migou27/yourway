import React, { useMemo } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import MapView, { Polyline, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic } from '../utils/haptics';

function isValidCoord(pt) {
  return Boolean(pt && typeof pt.latitude === 'number' && typeof pt.longitude === 'number' && !Number.isNaN(pt.latitude) && !Number.isNaN(pt.longitude));
}

export default function TransitStationSelectorView({
  networkTab, selectedLine, activeSlot, onSelectSlot, fromStation, toStation,
  onSwapStations, stationQuery, onChangeStationQuery, loadingStations,
  filteredStations, onPickStation, computingRoute, previewRoute, durationMin, onAdjustDuration, onSave,
}) {
  const { colors, isDark } = useTheme();
  const accent = selectedLine?.color || colors.primary;
  const onPrimary = colors.onPrimary || '#FFFFFF';

  const safePathCoords = useMemo(() => (previewRoute?.pathCoords || []).filter(isValidCoord), [previewRoute]);
  const canRenderMap = Boolean(isValidCoord(fromStation) && isValidCoord(toStation) && safePathCoords.length >= 2);
  const latDelta = canRenderMap ? Math.max(0.03, Math.abs(fromStation.latitude - toStation.latitude) * 1.6) : 0.08;
  const lngDelta = canRenderMap ? Math.max(0.03, Math.abs(fromStation.longitude - toStation.longitude) * 1.6) : 0.08;

  return (
    <View style={styles.body}>
      <View style={[styles.selectedLineBanner, { backgroundColor: colors.card }]}>
        <View style={[styles.lineBadge, { backgroundColor: accent }]}><Text style={styles.lineBadgeText}>{selectedLine?.code || '?'}</Text></View>
        <View style={styles.lineInfo}>
          <Text style={[styles.lineName, { color: colors.text }]}>{selectedLine?.name || 'Ligne sélectionnée'}</Text>
          <Text style={[styles.lineMeta, { color: colors.textSecondary }]}>
            {networkTab === 'sncf' ? 'Train national (TGV, Intercités, TER)' : `${selectedLine?.city || 'France'} · Choisissez départ et arrivée`}
          </Text>
        </View>
        {isValidCoord(fromStation) && isValidCoord(toStation) && (
          <Pressable
            onPress={() => { triggerSelectionHaptic(); onSwapStations(); }}
            accessible={true} accessibilityRole="button" accessibilityLabel="Inverser départ et arrivée"
            style={[styles.swapBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Ionicons name="swap-horizontal" size={18} color={colors.primary} />
          </Pressable>
        )}
      </View>

      <View style={styles.slotsRow}>
        <Pressable
          onPress={() => onSelectSlot('from')}
          accessible={true} accessibilityRole="button" accessibilityState={{ selected: activeSlot === 'from' }}
          accessibilityLabel={`Gare de départ : ${fromStation ? fromStation.name : 'non sélectionnée'}`}
          style={[styles.slotCard, { backgroundColor: colors.card, borderColor: activeSlot === 'from' ? colors.primary : colors.separator }]}
        >
          <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>1. Départ</Text>
          <Text style={[styles.slotValue, { color: fromStation ? colors.text : colors.primary }]} numberOfLines={1}>
            {fromStation ? fromStation.name : 'Choisir dans la liste...'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onSelectSlot('to')}
          accessible={true} accessibilityRole="button" accessibilityState={{ selected: activeSlot === 'to' }}
          accessibilityLabel={`Gare d'arrivée : ${toStation ? toStation.name : 'non sélectionnée'}`}
          style={[styles.slotCard, { backgroundColor: colors.card, borderColor: activeSlot === 'to' ? colors.primary : colors.separator }]}
        >
          <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>2. Arrivée</Text>
          <Text style={[styles.slotValue, { color: toStation ? colors.text : colors.primary }]} numberOfLines={1}>
            {toStation ? toStation.name : 'Choisir dans la liste...'}
          </Text>
        </Pressable>
      </View>

      {canRenderMap && (
        <View style={[styles.previewMapWrap, { borderColor: colors.separator }]}>
          <MapView
            key={`${fromStation.id}-${toStation.id}`}
            style={styles.previewMap}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            initialRegion={{
              latitude: (fromStation.latitude + toStation.latitude) / 2,
              longitude: (fromStation.longitude + toStation.longitude) / 2,
              latitudeDelta: latDelta,
              longitudeDelta: lngDelta,
            }}
          >
            <Polyline coordinates={safePathCoords} strokeColor={accent} strokeWidth={4} />
            <Marker coordinate={fromStation} title={fromStation.name} pinColor={colors.walk || colors.success} />
            <Marker coordinate={toStation} title={toStation.name} pinColor={colors.primary} />
          </MapView>
        </View>
      )}

      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <Ionicons name="location-outline" size={18} color={colors.textMuted} />
        <TextInput
          value={stationQuery}
          onChangeText={onChangeStationQuery}
          placeholder={networkTab === 'sncf' ? 'Rechercher une gare (Lyon, Bordeaux, Lille...)' : `Rechercher un arrêt sur ${selectedLine?.name || 'cette ligne'}...`}
          placeholderTextColor={colors.textMuted}
          accessible={true} accessibilityLabel="Rechercher une gare ou une station"
          style={[styles.searchInput, { color: colors.text }]}
        />
      </View>

      {loadingStations ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <ScrollView style={styles.flexList} contentContainerStyle={styles.listPad} keyboardShouldPersistTaps="handled">
          {(filteredStations || []).filter(isValidCoord).map((st) => {
            const isFrom = fromStation?.id === st.id;
            const isTo = toStation?.id === st.id;
            return (
              <Pressable
                key={st.id}
                onPress={() => onPickStation(st)}
                accessible={true} accessibilityRole="button" accessibilityState={{ selected: isFrom || isTo }}
                accessibilityLabel={`Choisir l'arrêt ${st.name}`}
                style={[styles.stationCard, { backgroundColor: colors.card, borderColor: isFrom || isTo ? accent : colors.separator }]}
              >
                <View style={[styles.stationDot, { borderColor: accent, backgroundColor: isFrom || isTo ? accent : colors.card }]} />
                <View style={styles.lineInfo}>
                  <Text style={[styles.stationName, { color: colors.text, fontWeight: isFrom || isTo ? '700' : '500' }]}>{st.name}</Text>
                  {Boolean(st.city) && <Text style={[styles.lineMeta, { color: colors.textSecondary }]}>{st.city}</Text>}
                </View>
                {isFrom && <Text style={[styles.tagPill, { backgroundColor: colors.primaryLight, color: colors.primary }]}>Départ</Text>}
                {isTo && <Text style={[styles.tagPill, { backgroundColor: colors.walkLight || colors.successLight, color: colors.walk || colors.successText }]}>Arrivée</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {(computingRoute || (previewRoute && isValidCoord(fromStation) && isValidCoord(toStation))) && (
        <View style={[styles.footerBox, { backgroundColor: colors.card, borderTopColor: colors.separator }]}>
          {computingRoute ? (
            <View style={styles.computingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.computingText, { color: colors.textSecondary }]}>Calcul du tracé de la ligne...</Text>
            </View>
          ) : (
            <View style={styles.footerContent}>
              {typeof onAdjustDuration === 'function' && (
                <View style={styles.durationRow}>
                  <Text style={[styles.durationLabel, { color: colors.textSecondary }]}>Durée théorique</Text>
                  <View style={styles.durationControls}>
                    <Pressable onPress={() => { triggerSelectionHaptic(); onAdjustDuration(-5); }} accessible={true} accessibilityRole="button" accessibilityLabel="Réduire la durée de 5 minutes" style={[styles.stepBtn, { backgroundColor: colors.surfaceSecondary }]}>
                      <Text style={[styles.stepBtnText, { color: colors.text }]}>−5</Text>
                    </Pressable>
                    <Text style={[styles.durationVal, { color: colors.text }]}>~{durationMin || previewRoute.expectedDurationMin || 20} min</Text>
                    <Pressable onPress={() => { triggerSelectionHaptic(); onAdjustDuration(5); }} accessible={true} accessibilityRole="button" accessibilityLabel="Augmenter la durée de 5 minutes" style={[styles.stepBtn, { backgroundColor: colors.surfaceSecondary }]}>
                      <Text style={[styles.stepBtnText, { color: colors.text }]}>+5</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              <Pressable onPress={onSave} accessible={true} accessibilityRole="button" accessibilityLabel={`Enregistrer le trajet de ${previewRoute.distanceKm} km`} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Ionicons name="checkmark-circle" size={20} color={onPrimary} />
                <Text style={[styles.saveBtnText, { color: onPrimary }]}>
                  Enregistrer ({previewRoute.distanceKm} km · ~{durationMin || previewRoute.expectedDurationMin || 20} min)
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  selectedLineBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 14, borderCurve: 'continuous', gap: 12, marginBottom: 10 },
  lineBadge: { minWidth: 46, height: 32, borderRadius: 9, borderCurve: 'continuous', paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  lineBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 }, lineInfo: { flex: 1 }, lineName: { fontSize: 16, fontWeight: '700' }, lineMeta: { fontSize: 12, marginTop: 2 },
  swapBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' }, slotsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  slotCard: { flex: 1, padding: 12, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1.5 }, slotTitle: { fontSize: 11, fontWeight: '600', marginBottom: 4 }, slotValue: { fontSize: 15, fontWeight: '700' },
  previewMapWrap: { height: 140, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 }, previewMap: { flex: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 46, borderRadius: 14, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 }, loader: { marginVertical: 32 }, flexList: { flex: 1 }, listPad: { paddingBottom: 24, gap: 8 },
  stationCard: { flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1, gap: 12 },
  stationDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 }, stationName: { fontSize: 15 },
  tagPill: { fontSize: 11, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  footerBox: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth }, footerContent: { gap: 8 },
  durationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, durationLabel: { fontSize: 13, fontWeight: '600' },
  durationControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { minWidth: 44, minHeight: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10 },
  stepBtnText: { fontSize: 14, fontWeight: '700' }, durationVal: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 64, textAlign: 'center' },
  computingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 10 }, computingText: { fontSize: 14, fontWeight: '600' },
  saveBtn: { minHeight: 52, borderRadius: 16, borderCurve: 'continuous', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }, saveBtnText: { fontSize: 15, fontWeight: '700' },
});
