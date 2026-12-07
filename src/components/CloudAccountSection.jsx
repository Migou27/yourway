import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ActivityIndicator, AccessibilityInfo, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from './GlassCard';
import { useTheme } from '../context/ThemeContext';
import { getCloudSyncStatus } from '../services/trackingSync';
import { radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '../utils/haptics';

export default function CloudAccountSection({
  user, isAuthenticated, onNavigateLogin, onNavigateRegister,
  onSignInDemo, onSyncNow, onRestoreBackup, onLogout, onDeleteAccount,
}) {
  const { colors, isDark } = useTheme();
  const [syncMessage, setSyncMessage] = useState('');
  const [syncIsError, setSyncIsError] = useState(false);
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
      const hasErr = Boolean(res?.lastError || (res?.failed || 0) > 0 || res?.skippedReason === 'no_supabase_session' || res?.skippedReason === 'missing_vault_key');
      const msg = user?.isDemo ? `Mode découverte actif (${nowTime})`
        : hasErr ? `Erreur Cloud : ${res?.lastError || 'synchronisation refusée'}`
        : res?.skippedReason === 'offline' ? 'Hors connexion · sauvegarde mise en attente'
        : res?.flushed > 0 ? `Sauvegarde terminée à ${nowTime}`
        : `Vos données sont à jour (${nowTime})`;
      setSyncIsError(hasErr);
      setSyncMessage(msg);
      AccessibilityInfo.announceForAccessibility?.(msg);
      if (hasErr) triggerWarningHaptic(); else triggerSuccessHaptic();
    } finally { setIsBusy(false); }
  };

  const handleRestore = async () => {
    if (isBusy || typeof onRestoreBackup !== 'function') return;
    setIsBusy(true);
    try {
      const res = await onRestoreBackup();
      const hasErr = !res?.restored;
      const msg = res?.restored
        ? `Récupéré : ${res.daysCount || 0} j · ${res.zonesCount || 0} zone(s) · ${res.routesCount || 0} transport(s)`
        : res?.reason === 'missing_vault_key' ? 'Reconnectez-vous pour déchiffrer votre sauvegarde.'
        : res?.errorMessage ? `Erreur Cloud : ${res.errorMessage}`
        : 'Aucune sauvegarde disponible pour ce compte.';
      setSyncIsError(hasErr);
      setSyncMessage(msg);
      AccessibilityInfo.announceForAccessibility?.(msg);
      if (hasErr) triggerWarningHaptic(); else triggerSuccessHaptic();
    } finally { setIsBusy(false); }
  };

  const ctaGradient = colors.ctaGradient || ['#48A3FF', '#1F73F5'];
  const onPrimary = colors.onPrimary || '#FFFFFF';

  if (!isAuthenticated) {
    return (
      <View style={styles.sectionWrap}>
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">COMPTE & SAUVEGARDE</Text>
        <GlassCard borderRadius={radius.xl} contentStyle={styles.cardPad}>
          <View style={styles.topRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.primaryLight, borderColor: isDark ? 'rgba(47,140,255,0.35)' : 'rgba(0,87,217,0.2)' }]}>
              <Ionicons name="lock-closed" size={22} color={colors.primary} />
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
              accessible={true} accessibilityRole="button" accessibilityLabel="Créer un compte gratuit" testID="settings-register-button"
              style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
            >
              <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.primaryBtn}>
                <Ionicons name="cloud-upload-outline" size={18} color={onPrimary} />
                <Text style={[styles.primaryBtnText, { color: onPrimary }]}>Créer un compte gratuit</Text>
              </LinearGradient>
            </Pressable>
            <View style={styles.secondaryRow}>
              <Pressable onPress={() => { triggerSelectionHaptic(); onNavigateLogin(); }} accessible={true} accessibilityRole="button" accessibilityLabel="Se connecter à un compte existant" testID="settings-login-button" style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator, opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Se connecter</Text>
              </Pressable>
              <Pressable onPress={() => { triggerSuccessHaptic(); onSignInDemo(); }} accessible={true} accessibilityRole="button" accessibilityLabel="Activer le compte de démo pré-rempli" testID="settings-demo-button" style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.primaryLight, borderColor: isDark ? 'rgba(47,140,255,0.35)' : 'rgba(0,87,217,0.2)', opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>Compte Démo</Text>
              </Pressable>
            </View>
          </View>
        </GlassCard>
      </View>
    );
  }

  return (
    <View style={styles.sectionWrap}>
      <GlassCard variant="accent" borderRadius={radius.xl} contentStyle={styles.cardPad}>
        <View style={styles.profileRow}>
          <View style={[styles.avatarRing, { borderColor: colors.walk || colors.primary }]}>
            <LinearGradient colors={ctaGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
              <Text style={[styles.avatarText, { color: onPrimary }]}>{(user?.fullName || 'Y')[0].toUpperCase()}</Text>
            </LinearGradient>
          </View>
          <View style={styles.infoCol}>
            <View style={styles.nameBadgeRow}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{user?.fullName || 'Utilisateur YourWay'}</Text>
              <View style={[styles.badge, { backgroundColor: colors.walkLight || colors.successLight, borderColor: isDark ? 'rgba(46, 213, 152, 0.48)' : 'rgba(14, 124, 91, 0.30)' }]}>
                <Text style={[styles.badgeText, { color: colors.walk || colors.successText }]}>{user?.isDemo ? 'DÉMO' : 'PROTÉGÉ'}</Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>{user?.email}</Text>
            <Text style={[styles.vaultMeta, { color: colors.textMuted }]}>
              {syncMeta.pendingCount > 0 ? `${syncMeta.pendingCount} en attente · ` : ''}Sauvegarde chiffrée active · Accès complet
            </Text>
          </View>
        </View>

        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
        <Pressable onPress={handleManualSync} disabled={isBusy} accessible={true} accessibilityRole="button" accessibilityLabel="Sauvegarder mes parcours maintenant" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
          {isBusy ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />}
          <Text style={[styles.actionText, { color: colors.text }]}>Sauvegarder maintenant</Text>
        </Pressable>

        {!user?.isDemo && (
          <>
            <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            <Pressable onPress={handleRestore} disabled={isBusy} accessible={true} accessibilityRole="button" accessibilityLabel="Récupérer ma sauvegarde sur cet iPhone" style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.7 : 1 }]}>
              <Ionicons name="cloud-download-outline" size={20} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.text }]}>Récupérer ma sauvegarde</Text>
            </Pressable>
          </>
        )}

        {Boolean(syncMessage) && <Text style={[styles.syncFeedback, { color: syncIsError ? colors.danger : (colors.walk || colors.success) }]}>{syncMessage}</Text>}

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
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 22 },
  sectionHeader: { ...typography.sectionHeader, marginBottom: 8, marginLeft: 4 },
  cardPad: { padding: 18 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 4 },
  nameBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  iconBadge: { width: 44, height: 44, borderRadius: 13, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  avatarRing: { width: 58, height: 58, borderRadius: 29, borderWidth: 2.5, padding: 2, justifyContent: 'center', alignItems: 'center' },
  avatar: { width: '100%', height: '100%', borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  avatarText: { ...typography.title, fontSize: 22 },
  infoCol: { flex: 1 },
  title: { ...typography.headline, fontSize: 18, flexShrink: 1 },
  subtitle: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  vaultMeta: { fontSize: 11, marginTop: 3, ...typography.tabular },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  btnGroup: { marginTop: 14, gap: 10 },
  primaryBtn: { minHeight: 46, borderRadius: 13, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryBtnText: { fontSize: 15, fontWeight: '700' },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: { flex: 1, minHeight: 44, borderRadius: 13, borderCurve: 'continuous', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  secondaryBtnText: { fontSize: 14, fontWeight: '600' },
  separator: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  actionRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionText: { fontSize: 15, fontWeight: '600' },
  syncFeedback: { fontSize: 12, fontWeight: '600', marginTop: 4, ...typography.tabular },
});
