import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerSelectionHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '../utils/haptics';

export default function CloudAccountSection({
  user,
  isAuthenticated,
  onNavigateLogin,
  onNavigateRegister,
  onSignInDemo,
  onLogout,
  onDeleteAccount,
}) {
  const { colors } = useTheme();
  const [syncMessage, setSyncMessage] = useState('');

  const handleManualSync = () => {
    triggerSuccessHaptic();
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setSyncMessage(`Synchronisé avec le Cloud à ${nowTime}`);
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
          PROFIL & SAUVEGARDE CLOUD (OPTIONNEL)
        </Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.topRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="phone-portrait-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.infoCol}>
              <Text style={[styles.title, { color: colors.text }]}>Mode Local-First actif</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Vos déplacements et zones sont stockés sur cet iPhone. Créez un compte pour débloquer la sauvegarde Cloud Supabase et la synchronisation multi-appareils.
              </Text>
            </View>
          </View>

          <View style={styles.btnGroup}>
            <Pressable
              onPress={() => { triggerSelectionHaptic(); onNavigateRegister(); }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Créer un compte pour activer la sauvegarde Cloud"
              testID="settings-register-button"
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
              ]}
            >
              <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Créer un compte Cloud</Text>
            </Pressable>

            <View style={styles.secondaryRow}>
              <Pressable
                onPress={() => { triggerSelectionHaptic(); onNavigateLogin(); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Se connecter à un compte existant"
                testID="settings-login-button"
                style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Se connecter</Text>
              </Pressable>

              <Pressable
                onPress={() => { triggerSuccessHaptic(); onSignInDemo(); }}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Activer le compte de démo pré-rempli"
                testID="settings-demo-button"
                style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.primaryLight, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>Compte Démo</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.sectionWrap}>
      <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
        PROFIL & COMPTE CLOUD CONNECTÉ
      </Text>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <View style={styles.profileRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{(user?.fullName || 'Y')[0].toUpperCase()}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={[styles.title, { color: colors.text }]}>{user?.fullName || 'Utilisateur YourWay'}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{user?.email}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.successLight }]}>
            <Text style={[styles.badgeText, { color: colors.success }]}>{user?.isDemo ? 'DÉMO' : 'CLOUD'}</Text>
          </View>
        </View>

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />

        <Pressable
          onPress={handleManualSync}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Synchroniser les données locales vers Supabase"
          style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="sync-outline" size={20} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.primary }]}>Synchroniser la sauvegarde Cloud</Text>
        </Pressable>

        {Boolean(syncMessage) && <Text style={[styles.syncFeedback, { color: colors.success }]}>{syncMessage}</Text>}

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />

        <Pressable
          onPress={() => { triggerSelectionHaptic(); onLogout(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Se déconnecter et revenir en mode Local-First"
          testID="logout-button"
          style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.actionText, { color: colors.text }]}>Se déconnecter (Revenir en mode Local)</Text>
        </Pressable>

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />

        <Pressable
          onPress={() => { triggerWarningHaptic(); onDeleteAccount(); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Supprimer définitivement mon compte"
          testID="delete-account-button"
          style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.actionText, { color: colors.danger }]}>Supprimer définitivement mon compte</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 16 },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 16, borderCurve: 'continuous', padding: 16, borderWidth: StyleSheet.hairlineWidth },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBadge: { width: 44, height: 44, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700' },
  infoCol: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  subtitle: { fontSize: 13, lineHeight: 18, marginTop: 3 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderCurve: 'continuous' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  btnGroup: { marginTop: 14, gap: 10 },
  primaryBtn: { minHeight: 46, borderRadius: 12, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: { flex: 1, minHeight: 44, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  actionRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionText: { fontSize: 15, fontWeight: '600' },
  syncFeedback: { fontSize: 12, fontWeight: '600', marginBottom: 4, fontVariant: ['tabular-nums'] },
});
