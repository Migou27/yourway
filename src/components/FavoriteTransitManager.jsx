import React, { useState } from 'react';
import { View, Text, Pressable, Switch, Alert, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from './GlassCard';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/tokens';
import TransitRoutePickerModal from './TransitRoutePickerModal';
import FavoriteRoutePreviewModal from './FavoriteRoutePreviewModal';
import { triggerLightHaptic, triggerWarningHaptic } from '../utils/haptics';

const FREE_LOCAL_ROUTE_LIMIT = 1;

export default function FavoriteTransitManager({
  routes = [],
  isAuthenticated = false,
  onPromptCloudAccount,
  onAddRoute,
  onDeleteRoute,
  onToggleRoute,
}) {
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [previewRoute, setPreviewRoute] = useState(null);

  const isLimitReached = !isAuthenticated && routes.length >= FREE_LOCAL_ROUTE_LIMIT;

  const handlePressAdd = () => {
    triggerLightHaptic();
    if (isLimitReached) {
      Alert.alert(
        'Trajets habituels illimités',
        'Sans compte, vous pouvez enregistrer 1 ligne favorite. Créez un compte gratuit pour ajouter toutes vos lignes et les retrouver partout.',
        [
          { text: 'Plus tard', style: 'cancel' },
          { text: 'Créer un compte', onPress: () => { if (typeof onPromptCloudAccount === 'function') onPromptCloudAccount(); } },
        ]
      );
      return;
    }
    setModalVisible(true);
  };

  return (
    <GlassCard borderRadius={20} style={styles.cardGap} contentStyle={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="train-outline" size={18} color={colors.primary} />
          </View>
          <View style={styles.titleTextWrap}>
            <Text style={[styles.cardTitle, { color: colors.text }]} accessibilityRole="header">
              Mes trajets habituels
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              {isAuthenticated
                ? 'Vos lignes complètent automatiquement vos déplacements, même sous terre'
                : `${routes.length}/${FREE_LOCAL_ROUTE_LIMIT} ligne incluse sans compte · Illimité avec compte`}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handlePressAdd}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={isLimitReached ? 'Ajouter un trajet favori, nécessite un compte Cloud' : 'Ajouter un trajet de transport favori'}
          testID="open-transit-picker-btn"
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: isLimitReached ? colors.surfaceSecondary : colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name={isLimitReached ? 'lock-closed' : 'add'} size={16} color={isLimitReached ? colors.primary : (colors.onPrimary || '#FFFFFF')} />
          <Text style={[styles.addBtnText, { color: isLimitReached ? colors.primary : (colors.onPrimary || '#FFFFFF') }]}>Ajouter</Text>
        </Pressable>
      </View>

      {routes.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Ajoutez vos lignes habituelles (métro, RER, train, tram) pour afficher un tracé fidèle même sous terre ou hors connexion.
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          {routes.map((route) => {
            const isEnabled = route.enabled !== false;
            return (
              <View key={route.id} style={[styles.routeRow, { borderTopColor: colors.separator }]}>
                <Pressable
                  onPress={() => { triggerLightHaptic(); setPreviewRoute(route); }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Afficher la carte du trajet ${route.fromStationName} vers ${route.toStationName}`}
                  testID={`favorite-route-item-${route.id}`}
                  style={({ pressed }) => [styles.routeMainBtn, { opacity: pressed ? 0.72 : 1 }]}
                >
                  <View style={[styles.badge, { backgroundColor: route.lineColor || colors.primary }]}>
                    <Text style={styles.badgeText}>{route.lineCode || route.lineMode}</Text>
                  </View>

                  <View style={styles.routeInfo}>
                    <Text style={[styles.routeStations, { color: colors.text }]} numberOfLines={1}>
                      {route.fromStationName} ↔ {route.toStationName}
                    </Text>
                    <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
                      {route.lineName} · {route.distanceKm || 0} km{route.expectedDurationMin ? ` · ~${route.expectedDurationMin} min` : ` · ${route.stationCount || 2} arrêts`}
                    </Text>
                  </View>
                  <Ionicons name="map-outline" size={16} color={colors.textMuted} />
                </Pressable>

                {onToggleRoute && (
                  <Switch
                    value={isEnabled}
                    onValueChange={() => { triggerLightHaptic(); onToggleRoute(route.id); }}
                    trackColor={{ false: colors.surfaceSecondary, true: colors.primary }}
                    accessible={true}
                    accessibilityRole="switch"
                    accessibilityLabel={`Activer la détection automatique du trajet ${route.lineName}`}
                  />
                )}

                <Pressable
                  onPress={() => { triggerWarningHaptic(); if (typeof onDeleteRoute === 'function') onDeleteRoute(route.id); }}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Supprimer le trajet ${route.lineName}`}
                  style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.65 : 1 }]}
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
        onConfirmRoute={(payload) => { if (typeof onAddRoute === 'function') onAddRoute(payload); }}
      />
      <FavoriteRoutePreviewModal
        route={previewRoute}
        visible={Boolean(previewRoute)}
        onClose={() => setPreviewRoute(null)}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  cardGap: { marginBottom: 16 },
  card: { padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconBox: { width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  titleTextWrap: { flex: 1 },
  cardTitle: { ...typography.headline },
  cardSubtitle: { fontSize: 12, marginTop: 2 },
  addBtn: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 22, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: 5 },
  addBtnText: { fontSize: 13, fontWeight: '700' },
  emptyBox: { borderRadius: 12, padding: 12 },
  emptyText: { fontSize: 13, lineHeight: 18 },
  listWrap: { marginTop: 2 },
  routeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 6 },
  routeMainBtn: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  badge: { minWidth: 38, height: 26, borderRadius: 7, paddingHorizontal: 7, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  routeInfo: { flex: 1 },
  routeStations: { fontSize: 14, fontWeight: '600' },
  routeMeta: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  deleteBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
