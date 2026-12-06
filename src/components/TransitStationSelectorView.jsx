import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import MapView, { Polyline, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function TransitStationSelectorView({
  networkTab, selectedLine, activeSlot, onSelectSlot, fromStation, toStation,
  onSwapStations, stationQuery, onChangeStationQuery, loadingStations,
  filteredStations, onPickStation, computingRoute, previewRoute, onSave,
}) {
  const { colors, isDark } = useTheme();
  const accent = selectedLine?.color || colors.primary;
  const latDelta = fromStation && toStation ? Math.max(0.03, Math.abs(fromStation.latitude - toStation.latitude) * 1.6) : 0.08;
  const lngDelta = fromStation && toStation ? Math.max(0.03, Math.abs(fromStation.longitude - toStation.longitude) * 1.6) : 0.08;

  return (
    <View style={styles.body}>
      <View style={[styles.selectedLineBanner, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <View style={[styles.lineBadge, { backgroundColor: accent }]}><Text style={styles.lineBadgeText}>{selectedLine?.code}</Text></View>
        <View style={styles.lineInfo}>
          <Text style={[styles.lineName, { color: colors.text }]}>{selectedLine?.name}</Text>
          <Text style={[styles.lineMeta, { color: colors.textSecondary }]}>
            {networkTab === 'sncf' ? 'Réseau ferré national (TGV, Intercités, TER)' : `${selectedLine?.city || 'France'} · Choisissez départ et arrivée`}
          </Text>
        </View>
        {fromStation && toStation && (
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
          style={[
            styles.slotCard,
            { backgroundColor: colors.card, borderColor: activeSlot === 'from' ? colors.primary : colors.separator },
          ]}
        >
          <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>1. Gare / Station de départ</Text>
          <Text style={[styles.slotValue, { color: fromStation ? colors.text : colors.primary }]} numberOfLines={1}>
            {fromStation ? fromStation.name : 'Choisir dans la liste...'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onSelectSlot('to')}
          accessible={true} accessibilityRole="button" accessibilityState={{ selected: activeSlot === 'to' }}
          accessibilityLabel={`Gare d'arrivée : ${toStation ? toStation.name : 'non sélectionnée'}`}
          style={[
            styles.slotCard,
            { backgroundColor: colors.card, borderColor: activeSlot === 'to' ? colors.primary : colors.separator },
          ]}
        >
          <Text style={[styles.slotTitle, { color: colors.textSecondary }]}>2. Gare / Station d’arrivée</Text>
          <Text style={[styles.slotValue, { color: toStation ? colors.text : colors.primary }]} numberOfLines={1}>
            {toStation ? toStation.name : 'Choisir dans la liste...'}
          </Text>
        </Pressable>
      </View>

      {previewRoute && previewRoute.pathCoords?.length >= 2 && (
        <View style={[styles.previewMapWrap, { borderColor: colors.separator }]}>
          <MapView
            key={`${fromStation?.id}-${toStation?.id}`}
            style={styles.previewMap}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            initialRegion={{
              latitude: (fromStation.latitude + toStation.latitude) / 2,
              longitude: (fromStation.longitude + toStation.longitude) / 2,
              latitudeDelta: latDelta,
              longitudeDelta: lngDelta,
            }}
          >
            <Polyline coordinates={previewRoute.pathCoords} strokeColor={accent} strokeWidth={4} />
            <Marker coordinate={fromStation} title={fromStation.name} pinColor={colors.success} />
            <Marker coordinate={toStation} title={toStation.name} pinColor={colors.primary} />
          </MapView>
        </View>
      )}

      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <Ionicons name="location-outline" size={18} color={colors.textMuted} />
        <TextInput
          value={stationQuery}
          onChangeText={onChangeStationQuery}
          placeholder={
            networkTab === 'sncf'
              ? 'Rechercher une gare en France (ex: Lyon, Bordeaux, Lille...)'
              : `Rechercher un arrêt sur ${selectedLine?.name}...`
          }
          placeholderTextColor={colors.textMuted}
          accessible={true}
          accessibilityLabel="Rechercher une gare ou une station"
          style={[styles.searchInput, { color: colors.text }]}
        />
      </View>

      {loadingStations ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <ScrollView style={styles.flexList} contentContainerStyle={styles.listPad} keyboardShouldPersistTaps="handled">
          {filteredStations.map((st) => {
            const isFrom = fromStation?.id === st.id;
            const isTo = toStation?.id === st.id;
            return (
              <Pressable
                key={st.id}
                onPress={() => onPickStation(st)}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: isFrom || isTo }}
                accessibilityLabel={`Choisir l'arrêt ${st.name}`}
                style={[
                  styles.stationCard,
                  { backgroundColor: colors.card, borderColor: isFrom || isTo ? accent : colors.separator },
                ]}
              >
                <View style={[styles.stationDot, { borderColor: accent, backgroundColor: isFrom || isTo ? accent : '#FFFFFF' }]} />
                <View style={styles.lineInfo}>
                  <Text style={[styles.stationName, { color: colors.text, fontWeight: isFrom || isTo ? '700' : '500' }]}>
                    {st.name}
                  </Text>
                  {st.city && <Text style={[styles.lineMeta, { color: colors.textSecondary }]}>{st.city}</Text>}
                </View>
                {isFrom && <Text style={[styles.tagPill, { backgroundColor: colors.primaryLight, color: colors.primary }]}>Départ</Text>}
                {isTo && <Text style={[styles.tagPill, { backgroundColor: colors.successLight, color: colors.success }]}>Arrivée</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {(computingRoute || previewRoute) && (
        <View style={[styles.footerBox, { backgroundColor: colors.card, borderTopColor: colors.separator }]}>
          {computingRoute ? (
            <View style={styles.computingRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.computingText, { color: colors.textSecondary }]}>Calcul du tracé ferroviaire réel...</Text>
            </View>
          ) : (
            <Pressable onPress={onSave} accessible={true} accessibilityRole="button" accessibilityLabel={`Enregistrer le trajet de ${previewRoute.distanceKm} km`} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
              <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>
                Enregistrer ({previewRoute.orderedStations.length} arrêts · {previewRoute.distanceKm} km sur rails)
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  selectedLineBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, gap: 12, marginBottom: 10 },
  lineBadge: { minWidth: 46, height: 32, borderRadius: 9, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  lineBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  lineInfo: { flex: 1 },
  lineName: { fontSize: 16, fontWeight: '700' },
  lineMeta: { fontSize: 12, marginTop: 2 },
  swapBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  slotsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  slotCard: { flex: 1, padding: 12, borderRadius: 14, borderWidth: 1.5 },
  slotTitle: { fontSize: 11, fontWeight: '600', marginBottom: 4 },
  slotValue: { fontSize: 15, fontWeight: '700' },
  previewMapWrap: { height: 145, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 },
  previewMap: { flex: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, minHeight: 46, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 },
  loader: { marginVertical: 32 },
  flexList: { flex: 1 },
  listPad: { paddingBottom: 24, gap: 8 },
  stationCard: { flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 14, borderWidth: 1, gap: 12 },
  stationDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  stationName: { fontSize: 15 },
  tagPill: { fontSize: 11, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  footerBox: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  computingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 10 },
  computingText: { fontSize: 14, fontWeight: '600' },
  saveBtn: { minHeight: 52, borderRadius: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
