import React, { useState } from 'react';
import { View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import TransitRoutePickerModal from './TransitRoutePickerModal';
import { triggerLightHaptic, triggerWarningHaptic } from '../utils/haptics';

export default function FavoriteTransitManager({
  routes = [],
  onAddRoute,
  onDeleteRoute,
  onToggleRoute,
}) {
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="train-outline" size={18} color={colors.primary} />
          </View>
          <View style={styles.titleTextWrap}>
            <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
              Trajets favoris (Transports)
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              Remplace les coupures GPS par le tracé réel de la ligne (Aller & Retour)
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            setModalVisible(true);
          }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Ajouter un trajet de transport favori"
          testID="open-transit-picker-btn"
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name="add" size={17} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Ajouter</Text>
        </Pressable>
      </View>

      {routes.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Aucun trajet enregistré. Ajoutez vos lignes habituelles (RER, Métro, Train, Tram) pour reconstituer vos trajets souterrains ou hors-ligne.
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          {routes.map((route) => {
            const isEnabled = route.enabled !== false;
            return (
              <View
                key={route.id}
                style={[styles.routeRow, { borderTopColor: colors.separator }]}
              >
                <View style={[styles.badge, { backgroundColor: route.lineColor || colors.primary }]}>
                  <Text style={styles.badgeText}>{route.lineCode || route.lineMode}</Text>
                </View>

                <View style={styles.routeInfo}>
                  <Text style={[styles.routeStations, { color: colors.text }]} numberOfLines={1}>
                    {route.fromStationName} ↔ {route.toStationName}
                  </Text>
                  <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
                    {route.lineName} · {route.stationCount || 2} arrêts · {route.distanceKm || 0} km
                  </Text>
                </View>

                {onToggleRoute && (
                  <Switch
                    value={isEnabled}
                    onValueChange={() => {
                      triggerLightHaptic();
                      onToggleRoute(route.id);
                    }}
                    trackColor={{ false: colors.surfaceSecondary, true: colors.primary }}
                  />
                )}

                <Pressable
                  onPress={() => {
                    triggerWarningHaptic();
                    if (typeof onDeleteRoute === 'function') onDeleteRoute(route.id);
                  }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Supprimer le trajet ${route.lineName}`}
                  style={styles.deleteBtn}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      <TransitRoutePickerModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onConfirmRoute={(payload) => {
          if (typeof onAddRoute === 'function') onAddRoute(payload);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20, borderCurve: 'continuous', padding: 16,
    borderWidth: StyleSheet.hairlineWidth, marginBottom: 16,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconBox: { width: 36, height: 36, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  titleTextWrap: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
  cardSubtitle: { fontSize: 12, marginTop: 2 },
  addBtn: { minHeight: 38, paddingHorizontal: 12, borderRadius: 19, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptyBox: { borderRadius: 12, padding: 12 },
  emptyText: { fontSize: 13, lineHeight: 18 },
  listWrap: { marginTop: 2 },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 10 },
  badge: { minWidth: 38, height: 26, borderRadius: 7, paddingHorizontal: 7, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  routeInfo: { flex: 1 },
  routeStations: { fontSize: 14, fontWeight: '600' },
  routeMeta: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  deleteBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
});
