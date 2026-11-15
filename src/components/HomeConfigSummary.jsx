import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic } from '../utils/haptics';

export default function HomeConfigSummary({
  todaySchedule,
  activeZonesCount,
  pointCount,
  isAuthenticated,
  onNavigateRules,
  onNavigateActivity,
  onNavigateSettings,
  onOpenOnboarding,
}) {
  const { colors } = useTheme();

  const rows = [
    {
      key: 'schedule',
      icon: 'time-outline',
      iconColor: colors.primary,
      iconBg: colors.primaryLight,
      title: `Plage du jour (${todaySchedule.dayLabel})`,
      value: todaySchedule.enabled ? `${todaySchedule.startHour} – ${todaySchedule.endHour}` : 'Désactivé',
      subtitle: todaySchedule.isCustom ? 'Horaire spécifique à ce jour' : 'Planning hebdomadaire générique',
      onPress: onNavigateRules,
      a11y: 'Modifier la plage horaire de suivi',
    },
    {
      key: 'zones',
      icon: 'shield-checkmark-outline',
      iconColor: colors.danger,
      iconBg: colors.dangerLight,
      title: 'Zones de non-suivi',
      value: `${activeZonesCount} active(s)`,
      subtitle: 'Filtrage Haversine local sur cet iPhone',
      onPress: onNavigateRules,
      a11y: 'Gérer les zones géographiques de non-suivi',
    },
    {
      key: 'replay',
      icon: 'footsteps-outline',
      iconColor: colors.success,
      iconBg: colors.successLight,
      title: 'Mode Empreintes (Replay)',
      value: `${pointCount} pts`,
      subtitle: 'Lecture automatique & scrollbar horaire',
      onPress: onNavigateActivity,
      a11y: 'Accéder au suivi et rejouer vos déplacements',
    },
    {
      key: 'storage',
      icon: isAuthenticated ? 'cloud-done-outline' : 'phone-portrait-outline',
      iconColor: colors.primary,
      iconBg: colors.primaryLight,
      title: isAuthenticated ? 'Sauvegarde Cloud active' : 'Stockage Local-First',
      value: isAuthenticated ? 'Connecté' : 'Interne',
      subtitle: isAuthenticated ? 'Synchronisé avec votre compte Supabase' : 'Fonctionne sans compte · Créer un compte en option',
      onPress: onNavigateSettings,
      a11y: 'Gérer le profil, le stockage et les paramètres',
    },
  ];

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
        PARAMÉTRAGES ACTIFS & FONCTIONNALITÉS
      </Text>

      <View style={[styles.groupedCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        {rows.map((item, idx) => (
          <React.Fragment key={item.key}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                item.onPress();
              }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={item.a11y}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.iconBox, { backgroundColor: item.iconBg }]}>
                <Ionicons name={item.icon} size={19} color={item.iconColor} />
              </View>
              <View style={styles.rowBody}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>{item.subtitle}</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{item.value}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </Pressable>
            {idx < rows.length - 1 && (
              <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />
            )}
          </React.Fragment>
        ))}
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onOpenOnboarding();
        }}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel="Vérifier les autorisations de localisation et notifications"
        style={({ pressed }) => [styles.permissionsLink, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="information-circle-outline" size={17} color={colors.primary} />
        <Text style={[styles.permissionsLinkText, { color: colors.primary }]}>
          Vérifier les autorisations iOS (GPS & Notifications)
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  groupedCard: { borderRadius: 14, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { minHeight: 62, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 34, height: 34, borderRadius: 9, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  rowBody: { flex: 1, paddingRight: 8 },
  rowTitle: { fontSize: 16, fontWeight: '500', letterSpacing: -0.3 },
  rowSubtitle: { fontSize: 12, marginTop: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowValue: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  insetSeparator: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  permissionsLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  permissionsLinkText: { fontSize: 13, fontWeight: '600' },
});
