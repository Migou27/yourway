import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ActivityIndicator, AccessibilityInfo, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { getCloudSyncStatus } from '../services/trackingSync';
import { typography } from '../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '../utils/haptics';

export default function CloudAccountSection({
  user, isAuthenticated, onNavigateLogin, onNavigateRegister,
  onSignInDemo, onSyncNow, onRestoreBackup, onLogout, onDeleteAccount,
}) {
  const { colors } = useTheme();
  const [syncMessage, setSyncMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [syncMeta, setSyncMeta] = useState({ pendingCount: 0, lastSyncAt: null, isCloudSyncEnabled: false });

  useEffect(() => {
    if (!isAuthenticated) return;
    getCloudSyncStatus().then(setSyncMeta).catch(() => {});
  }, [isAuthenticated, syncMessage]);

  const handleManualSync = async () => {
    if (isBusy || typeof onSyncNow !== 'function') return;
    setIsBusy(true);
    try {
      const res = await onSyncNow();
      const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const msg = res?.flushed > 0
        ? `Sauvegarde terminée à ${nowTime}`
        : res?.skippedReason === 'offline'
        ? `Hors connexion · sauvegarde mise en attente`
        : user?.isDemo
        ? `Mode découverte actif (${nowTime})`
        : `Vos données sont à jour (${nowTime})`;
      setSyncMessage(msg);
      AccessibilityInfo.announceForAccessibility?.(msg);
      triggerSuccessHaptic();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestore = async () => {
    if (isBusy || typeof onRestoreBackup !== 'function') return;
    setIsBusy(true);
    try {
      const res = await onRestoreBackup();
      const msg = res?.restored
        ? `Sauvegarde récupérée (${res.daysCount || 0} jour${res.daysCount > 1 ? 's' : ''})`
        : 'Aucune sauvegarde disponible pour ce compte.';
      setSyncMessage(msg);
      AccessibilityInfo.announceForAccessibility?.(msg);
      triggerSuccessHaptic();
    } finally {
      setIsBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">
          COMPTE & SAUVEGARDE
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
          <View style={styles.topRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="lock-closed-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.infoCol}>
              <Text style={[styles.title, { color: colors.text }]}>Vos données restent sur cet iPhone</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Créez un compte gratuit pour sauvegarder vos parcours de manière chiffrée, consulter votre historique mensuel et enregistrer tous vos trajets habituels.
              </Text>
            </View>
          </View>
          <View style={styles.btnGroup}>
            <Pressable
              onPress={() => { triggerSelectionHaptic(); onNavigateRegister(); }}
              accessible={true} accessibilityRole="button" accessibilityLabel="Créer un compte gratuit"
              testID="settings-register-button"
              style={({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
            >
              <Ionicons name="cloud-upload-outline" size={18} color={colors.onPrimary || '#FFFFFF'} />
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary || '#FFFFFF' }]}>Créer un compte gratuit</Text>
            </Pressable>
            <View style={styles.secondaryRow}>
              <Pressable
                onPress={() => { triggerSelectionHaptic(); onNavigateLogin(); }}
                accessible={true} accessibilityRole="button" accessibilityLabel="Se connecter à un compte existant"
                testID="settings-login-button"
                style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.75 : 1 }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Se connecter</Text>
              </Pressable>
              <Pressable
                onPress={() => { triggerSuccessHaptic(); onSignInDemo(); }}
                accessible={true} accessibilityRole="button" accessibilityLabel="Activer le compte de démo pré-rempli"
                testID="settings-demo-button"
                style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.primaryLight, opacity: pressed ? 0.75 : 1 }]}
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
        MON COMPTE
      </Text>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.goldBorder || colors.glassBorder || colors.separator }]}>
        <View style={styles.profileRow}>
          <View style={[styles.avatar, { backgroundColor: colors.primaryLight, borderColor: colors.gold || colors.primary }]}>
            <Text style={[styles.avatarText, { color: colors.text }]}>{(user?.fullName || 'Y')[0].toUpperCase()}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={[styles.title, { color: colors.text }]}>{user?.fullName || 'Utilisateur YourWay'}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{user?.email}</Text>
            <Text style={[styles.vaultMeta, { color: colors.textMuted }]}>
              {syncMeta.pendingCount > 0 ? `${syncMeta.pendingCount} en attente · ` : ''}Sauvegarde chiffrée active · Accès complet
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.goldLight || colors.successLight, borderColor: colors.goldBorder || colors.separator }]}>
            <Text style={[styles.badgeText, { color: colors.gold || colors.successText }]}>{user?.isDemo ? 'DÉMO' : 'PROTÉGÉ'}</Text>
          </View>
        </View>

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
        <Pressable onPress={handleManualSync} disabled={isBusy} accessible={true} accessibilityRole="button" accessibilityLabel="Sauvegarder mes parcours maintenant" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
          {isBusy ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />}
          <Text style={[styles.actionText, { color: colors.primary }]}>Sauvegarder maintenant</Text>
        </Pressable>

        {!user?.isDemo && (
          <>
            <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            <Pressable onPress={handleRestore} disabled={isBusy} accessible={true} accessibilityRole="button" accessibilityLabel="Récupérer ma sauvegarde sur cet iPhone" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
              <Ionicons name="cloud-download-outline" size={20} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>Récupérer ma sauvegarde</Text>
            </Pressable>
          </>
        )}

        {Boolean(syncMessage) && <Text style={[styles.syncFeedback, { color: colors.successText || colors.success }]}>{syncMessage}</Text>}

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
        <Pressable onPress={() => { triggerSelectionHaptic(); onLogout(); }} accessible={true} accessibilityRole="button" accessibilityLabel="Se déconnecter" testID="logout-button" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="log-out-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.actionText, { color: colors.text }]}>Se déconnecter</Text>
        </Pressable>

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
        <Pressable onPress={() => { triggerWarningHaptic(); onDeleteAccount(); }} accessible={true} accessibilityRole="button" accessibilityLabel="Supprimer définitivement mon compte" testID="delete-account-button" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.actionText, { color: colors.danger }]}>Supprimer définitivement mon compte</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 22 },
  sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, padding: 16 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBadge: { width: 44, height: 44, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  avatarText: { ...typography.headline, fontSize: 19 },
  infoCol: { flex: 1 },
  title: { ...typography.headline, fontSize: 17 },
  subtitle: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  vaultMeta: { fontSize: 11, marginTop: 3, fontVariant: ['tabular-nums'] },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  btnGroup: { marginTop: 14, gap: 10 },
  primaryBtn: { minHeight: 46, borderRadius: 12, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: { flex: 1, minHeight: 44, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: 8 },
  actionRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionText: { fontSize: 15, fontWeight: '600' },
  syncFeedback: { fontSize: 12, fontWeight: '600', marginTop: 6, fontVariant: ['tabular-nums'] },
});
