import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import CloudAccountSection from '../../src/components/CloudAccountSection';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useI18n } from '../../src/context/I18nContext';
import { sendLocalTrackingNotification } from '../../src/services/notificationService';
import { triggerLightHaptic, triggerSelectionHaptic } from '../../src/utils/haptics';

const SIM_STATES = [
  { label: 'Nominal', state: { isLoading: false, isError: false, isOffline: false } },
  { label: 'Skeleton', state: { isLoading: true, isError: false, isOffline: false } },
  { label: 'Erreur', state: { isLoading: false, isError: true, isOffline: false } },
  { label: 'Hors-ligne', state: { isLoading: false, isError: false, isOffline: true } },
];

export default function SettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, isAuthenticated, signInWithDemo, signOut, deleteAccount } = useAuth();
  const { notificationsEnabled, setNotificationsEnabled, schedule, exclusionZones, setScreenSimState } = useTracking();
  const { language, setLanguage } = useI18n();
  const router = useRouter();

  const handleDeleteAccount = () => {
    Alert.alert(
      'Supprimer définitivement le compte',
      'Cette action est irréversible. Toutes vos données Cloud seront supprimées conformément au RGPD.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => deleteAccount() },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">Paramètres</Text>

        <CloudAccountSection
          user={user}
          isAuthenticated={isAuthenticated}
          onNavigateLogin={() => router.push('/(auth)/login')}
          onNavigateRegister={() => router.push('/(auth)/register')}
          onSignInDemo={signInWithDemo}
          onLogout={signOut}
          onDeleteAccount={handleDeleteAccount}
        />

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
          APPARENCE & LANGUE
        </Text>
        <View style={[styles.groupedCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="moon-outline" size={20} color={colors.primary} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>Mode Sombre</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={() => { triggerLightHaptic(); toggleTheme(); }}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityLabel="Activer le mode sombre"
              testID="dark-mode-switch"
            />
          </View>

          <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="language-outline" size={20} color={colors.primary} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>Langue de l’application</Text>
            </View>
            <Pressable
              onPress={() => { triggerSelectionHaptic(); setLanguage(language === 'fr' ? 'en' : 'fr'); }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Changer la langue Français ou Anglais"
              testID="language-toggle-button"
              style={({ pressed }) => [styles.langChip, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.langChipText, { color: colors.text }]}>
                {language === 'fr' ? 'Français (FR)' : 'English (EN)'}
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
          AUTORISATIONS & SUIVI NATIF (IOS)
        </Text>
        <View style={[styles.groupedCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={20} color={colors.warning} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>Notifications de suivi</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(val) => {
                triggerLightHaptic();
                setNotificationsEnabled(val);
                if (val) sendLocalTrackingNotification('Notifications YourWay activées', 'Alertes de plage horaire et de zones de non-suivi actives.');
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityLabel="Activer les notifications locales de suivi"
              testID="notifications-switch"
            />
          </View>

          <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />

          <Pressable
            onPress={() => { triggerSelectionHaptic(); router.push('/(tabs)/rules'); }}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Configurer la plage horaire et les zones de non-suivi"
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="location-outline" size={20} color={colors.success} />
              <View>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Plages & Zones de non-suivi</Text>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>
                  {schedule.startHour}–{schedule.endHour} · {exclusionZones.length} zones configurées
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />

          <Pressable
            onPress={() => { triggerSelectionHaptic(); router.push('/onboarding'); }}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir l'écran des autorisations de localisation et notifications"
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>Autorisations système (GPS & Notifs)</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
          SIMULATEUR DES 5 ÉTATS D’ÉCRAN (SOUTENANCE)
        </Text>
        <View style={[styles.simCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.simRow}>
            {SIM_STATES.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => { triggerSelectionHaptic(); setScreenSimState(item.state); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Simuler l'état ${item.label}`}
                style={({ pressed }) => [styles.simChip, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.simChipText, { color: colors.text }]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 36 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.4, marginBottom: 16 },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  groupedCard: { borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', marginBottom: 18 },
  row: { minHeight: 54, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '500', letterSpacing: -0.3 },
  rowSubtitle: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  insetSeparator: { height: StyleSheet.hairlineWidth, marginLeft: 46 },
  langChip: { minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  langChipText: { fontSize: 13, fontWeight: '600' },
  simCard: { borderRadius: 16, borderCurve: 'continuous', padding: 14, borderWidth: StyleSheet.hairlineWidth },
  simRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  simChip: { minHeight: 44, minWidth: 74, paddingHorizontal: 12, borderRadius: 10, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  simChipText: { fontSize: 13, fontWeight: '600' },
});
