import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { useI18n } from '../../src/context/I18nContext';
import { sendLocalTrackingNotification } from '../../src/services/notificationService';

export default function SettingsScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const {
    notificationsEnabled,
    setNotificationsEnabled,
    schedule,
    exclusionZones,
    screenSimState,
    setScreenSimState,
  } = useTracking();
  const { language, setLanguage } = useI18n();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Supprimer définitivement le compte',
      'Cette action est irréversible. Toutes vos données de parcours, plages horaires et zones de non-suivi seront supprimées conformément au RGPD.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await deleteAccount();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text
          style={[styles.screenTitle, { color: colors.text }]}
          accessibilityRole="header"
        >
          Paramètres
        </Text>

        {/* 1. Profil */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Text style={styles.avatarText}>
                {(user?.fullName || 'Y')[0].toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {user?.fullName || 'Utilisateur YourWay'}
              </Text>
              <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>
                {user?.email || 'demo@yourway.app'}
              </Text>
            </View>
            {user?.isDemo && (
              <View style={[styles.demoBadge, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.demoBadgeText, { color: colors.primary }]}>
                  DÉMO
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* 2. Apparence (Mode Sombre / Clair) */}
        <Text
          style={[styles.sectionHeader, { color: colors.textSecondary }]}
          accessibilityRole="header"
        >
          APPARENCE & LANGUE
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingLabelGroup}>
              <Ionicons name="moon-outline" size={20} color={colors.primary} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Mode Sombre
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityLabel="Activer le mode sombre"
              testID="dark-mode-switch"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.separator }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingLabelGroup}>
              <Ionicons name="language-outline" size={20} color={colors.primary} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Langue de l’application
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.langBtn, { backgroundColor: colors.surfaceSecondary }]}
              onPress={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Changer la langue Français ou Anglais"
              testID="language-toggle-button"
            >
              <Text style={[styles.langBtnText, { color: colors.text }]}>
                {language === 'fr' ? 'Français (FR)' : 'English (EN)'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Fonctionnalités téléphone : Notifications & Localisation */}
        <Text
          style={[styles.sectionHeader, { color: colors.textSecondary }]}
          accessibilityRole="header"
        >
          FONCTIONNALITÉS DU TÉLÉPHONE (IOS)
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingLabelGroup}>
              <Ionicons name="notifications-outline" size={20} color={colors.warning} />
              <Text style={[styles.settingText, { color: colors.text }]}>
                Notifications de suivi
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(val) => {
                setNotificationsEnabled(val);
                if (val) {
                  sendLocalTrackingNotification(
                    'Notifications YourWay activées',
                    'Vous serez informé des changements de plage horaire et de zones.'
                  );
                }
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              accessible={true}
              accessibilityRole="switch"
              accessibilityLabel="Activer les notifications locales de suivi"
              testID="notifications-switch"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.separator }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => router.push('/(tabs)/rules')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Gérer la localisation, la plage horaire et les zones de non-suivi"
          >
            <View style={styles.settingLabelGroup}>
              <Ionicons name="location-outline" size={20} color={colors.success} />
              <View>
                <Text style={[styles.settingText, { color: colors.text }]}>
                  Localisation arrière-plan (Toujours)
                </Text>
                <Text style={[styles.settingSubtext, { color: colors.textSecondary }]}>
                  {schedule.startHour}–{schedule.endHour} • {exclusionZones.length} zones d’exclusion
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* 4. Simulateur des 5 États d'Écran (pour la démo de soutenance) */}
        <Text
          style={[styles.sectionHeader, { color: colors.textSecondary }]}
          accessibilityRole="header"
        >
          DÉMO SOUTENANCE : TESTER LES 5 ÉTATS D’ÉCRAN
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.simButtonsRow}>
            {[
              {
                label: 'Nominal',
                state: { isLoading: false, isError: false, isOffline: false },
              },
              {
                label: 'Chargement',
                state: { isLoading: true, isError: false, isOffline: false },
              },
              {
                label: 'Erreur',
                state: { isLoading: false, isError: true, isOffline: false },
              },
              {
                label: 'Hors-ligne',
                state: { isLoading: false, isError: false, isOffline: true },
              },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.simChip,
                  { backgroundColor: colors.surfaceSecondary },
                ]}
                onPress={() => setScreenSimState(item.state)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Simuler l'état ${item.label}`}
              >
                <Text style={[styles.simChipText, { color: colors.text }]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[styles.simHint, { color: colors.textMuted }]}>
            État actif :{' '}
            {screenSimState.isLoading
              ? 'Loading'
              : screenSimState.isError
              ? 'Error'
              : screenSimState.isOffline
              ? 'Offline'
              : 'Content'}
          </Text>
        </View>

        {/* 5. Compte & Suppression RGPD */}
        <Text
          style={[styles.sectionHeader, { color: colors.textSecondary }]}
          accessibilityRole="header"
        >
          COMPTE & VIE PRIVÉE (RGPD)
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            style={styles.accountActionBtn}
            onPress={handleLogout}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter du compte"
            testID="logout-button"
          >
            <Ionicons name="log-out-outline" size={20} color={colors.primary} />
            <Text style={[styles.accountActionText, { color: colors.primary }]}>
              Se déconnecter
            </Text>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.separator }]} />

          <TouchableOpacity
            style={styles.accountActionBtn}
            onPress={handleDeleteAccount}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Supprimer définitivement mon compte"
            testID="delete-account-button"
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={[styles.accountActionText, { color: colors.danger }]}>
              Supprimer définitivement mon compte
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 36,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 16,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 6,
    marginLeft: 4,
  },
  card: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  demoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  demoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  settingRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingText: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  langBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  langBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  simButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  simChip: {
    minHeight: 44,
    minWidth: 76,
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  simChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  simHint: {
    fontSize: 12,
    marginTop: 10,
  },
  accountActionBtn: {
    minHeight: 48,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accountActionText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
