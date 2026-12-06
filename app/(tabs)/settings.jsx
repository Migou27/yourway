import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import GlassCard from '../../src/components/GlassCard';
import CloudAccountSection from '../../src/components/CloudAccountSection';
import SegmentedControl from '../../src/components/SegmentedControl';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { spacing, radius, typography, FLOATING_TAB_BAR_OFFSET } from '../../src/theme/tokens';
import { sendLocalTrackingNotification } from '../../src/services/notificationService';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '../../src/utils/haptics';

const THEME_OPTIONS = [
  { key: 'system', label: 'Système', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Clair', icon: 'sunny-outline' },
  { key: 'dark', label: 'Sombre', icon: 'moon-outline' },
];

const SIM_STATES = [
  { label: 'Normal', state: { isLoading: false, isError: false, isOffline: false } },
  { label: 'Chargement', state: { isLoading: true, isError: false, isOffline: false } },
  { label: 'Erreur', state: { isLoading: false, isError: true, isOffline: false } },
  { label: 'Hors connexion', state: { isLoading: false, isError: false, isOffline: true } },
];

export default function SettingsScreen() {
  const { colors, isDark, themeMode, setThemeMode } = useTheme();
  const { user, isAuthenticated, signInWithDemo, signOut, deleteAccount } = useAuth();
  const {
    isMockDataEnabled, loadMockData, clearMockData, notificationsEnabled, setNotificationsEnabled,
    syncToCloud, restoreFromCloud, setScreenSimState,
  } = useTracking();
  const router = useRouter();
  const [mockBanner, setMockBanner] = useState('');

  const handleDeleteAccount = () => Alert.alert(
    'Supprimer définitivement le compte',
    'Cette action est irréversible. Toutes vos données sauvegardées seront effacées définitivement.',
    [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => deleteAccount() }]
  );

  const handleToggleMockData = async (enabled) => {
    if (enabled) {
      triggerSuccessHaptic(); await loadMockData();
      setMockBanner('3 journées d’exemple ont été chargées.');
    } else {
      triggerWarningHaptic(); await clearMockData();
      setMockBanner('Les parcours d’exemple ont été retirés.');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <TopographicBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">Paramètres</Text>

        <CloudAccountSection
          user={user} isAuthenticated={isAuthenticated}
          onNavigateLogin={() => router.push('/(auth)/login')}
          onNavigateRegister={() => router.push('/(auth)/register')}
          onSignInDemo={signInWithDemo} onSyncNow={() => syncToCloud(user?.id)}
          onRestoreBackup={() => restoreFromCloud(user?.id)}
          onLogout={signOut} onDeleteAccount={handleDeleteAccount}
        />

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">APPARENCE</Text>
        <GlassCard borderRadius={radius.lg} style={styles.cardGap} contentStyle={styles.themeBlock}>
          <SegmentedControl
            selectedKey={themeMode}
            onSelect={(opt) => setThemeMode(opt.key)}
            accessibilityLabel="Choisir le thème Système, Clair ou Sombre"
            options={THEME_OPTIONS.map((o) => ({
              ...o,
              testID: `theme-option-${o.key}`,
              accessibilityLabel: `Thème ${o.label}`,
            }))}
          />
        </GlassCard>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">AUTORISATIONS & NOTIFICATIONS</Text>
        <GlassCard borderRadius={radius.lg} style={styles.cardGap}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iosBadge, { backgroundColor: colors.goldLight || colors.warningLight, borderColor: colors.goldBorder || colors.separator }]}>
                <Ionicons name="notifications" size={17} color={colors.gold || colors.warning} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Notifications de suivi</Text>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>Zones privées, plages horaires et transports</Text>
              </View>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(val) => { triggerLightHaptic(); setNotificationsEnabled(val); if (val) sendLocalTrackingNotification('Notifications YourWay activées', 'Alertes de suivi actives.', '/(tabs)/settings'); }}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true} accessibilityRole="switch" accessibilityLabel="Activer les notifications locales de suivi" testID="notifications-switch"
            />
          </View>
          <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />
          <Pressable
            onPress={() => { triggerSelectionHaptic(); router.push('/onboarding'); }}
            accessible={true} accessibilityRole="button"
            accessibilityLabel="Ouvrir l'écran des autorisations de localisation et notifications"
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceSecondary : 'transparent' }]}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iosBadge, { backgroundColor: colors.walkLight || colors.successLight, borderColor: isDark ? 'rgba(46,213,152,0.35)' : 'rgba(14,124,91,0.2)' }]}>
                <Ionicons name="shield-checkmark" size={17} color={colors.walk || colors.success} />
              </View>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Localisation et notifications</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </GlassCard>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">OUTILS DE DÉMONSTRATION</Text>
        <GlassCard borderRadius={radius.lg} style={styles.cardGap}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iosBadge, { backgroundColor: colors.primaryLight, borderColor: isDark ? 'rgba(47,140,255,0.35)' : 'rgba(0,87,217,0.2)' }]}>
                <Ionicons name="flask" size={17} color={colors.primary} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Afficher des parcours d’exemple</Text>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>Ajoute 3 journées de démonstration pour explorer la carte</Text>
              </View>
            </View>
            <Switch
              value={Boolean(isMockDataEnabled)} onValueChange={handleToggleMockData}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true} accessibilityRole="switch" accessibilityLabel="Activer ou désactiver les données de démonstration" testID="mock-data-switch"
            />
          </View>
          {Boolean(mockBanner) && <Text style={[styles.mockFeedback, { color: colors.primary }]}>{mockBanner}</Text>}
          <View style={[styles.insetSeparator, { backgroundColor: colors.separator }]} />
          <View style={styles.simBlock}>
            <Text style={[styles.simLabel, { color: colors.textSecondary }]}>Tester les états de l’application</Text>
            <View style={styles.simRow}>
              {SIM_STATES.map((item) => (
                <Pressable
                  key={item.label}
                  onPress={() => { triggerSelectionHaptic(); setScreenSimState(item.state); }}
                  accessible={true} accessibilityRole="button" accessibilityLabel={`Simuler l'état ${item.label}`}
                  style={({ pressed }) => [styles.simChip, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator, opacity: pressed ? 0.7 : 1 }]}
                >
                  <Text style={[styles.simChipText, { color: colors.text }]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flexOne: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: FLOATING_TAB_BAR_OFFSET },
  largeTitle: { ...typography.largeTitle, marginBottom: spacing.lg },
  sectionHeader: { ...typography.sectionHeader, marginBottom: spacing.sm, marginLeft: spacing.xs },
  cardGap: { marginBottom: spacing.xl },
  iosBadge: { width: 34, height: 34, borderRadius: 10, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  themeBlock: { padding: spacing.sm },
  row: { minHeight: 58, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1, paddingRight: spacing.sm },
  rowTitle: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  rowSubtitle: { fontSize: 12, marginTop: 2, ...typography.tabular },
  mockFeedback: { fontSize: 12, fontWeight: '600', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  insetSeparator: { height: StyleSheet.hairlineWidth, marginLeft: 62 },
  simBlock: { padding: spacing.lg, gap: spacing.sm },
  simLabel: { fontSize: 13, fontWeight: '600' },
  simRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  simChip: { minHeight: 44, minWidth: 74, paddingHorizontal: spacing.md, borderRadius: radius.sm, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  simChipText: { fontSize: 13, fontWeight: '600' },
});
