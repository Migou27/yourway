import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Animated, Pressable, AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import Constants from 'expo-constants';
import AppBrandMark from './AppBrandMark';
import { useAuth } from '../context/AuthContext';
import { useTracking } from '../context/TrackingContext';
import { fonts, radius, typography } from '../theme/tokens';

const SPLASH_DURATION_MS = 1650;

/**
 * Écran d'ouverture animé (Title Screen Atlas Nocturne) — 1,6s puis transition automatique.
 * Un tap permet d'entrer instantanément ; désactivé en environnement Jest.
 */
export default function LaunchSplashOverlay() {
  const { user, isAuthenticated } = useAuth();
  const { trackingStatus } = useTracking();
  const [visible, setVisible] = useState(process.env.JEST_WORKER_ID === undefined);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const dismissedRef = useRef(false);

  const dismissNow = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    Animated.timing(fadeAnim, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => setVisible(false));
  }, [fadeAnim]);

  useEffect(() => {
    if (!visible) return undefined;
    let timer = null;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((reduced) => {
        const dur = reduced ? 700 : SPLASH_DURATION_MS;
        Animated.parallel([
          Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }),
          Animated.timing(progressAnim, { toValue: 1, duration: dur - 220, useNativeDriver: false }),
        ]).start();
        timer = setTimeout(dismissNow, dur);
      })
      .catch(() => {
        timer = setTimeout(dismissNow, SPLASH_DURATION_MS);
      });
    return () => { if (timer) clearTimeout(timer); };
  }, [visible, dismissNow, scaleAnim, progressAnim]);

  if (!visible) return null;

  const appVersion = Constants?.expoConfig?.version || '1.0.0';
  const initials = (user?.fullName || 'YW').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const statusMap = {
    active: { label: 'Suivi actif', color: '#2ED598' },
    in_exclusion_zone: { label: 'Zone privée', color: '#FF5A52' },
    out_of_schedule: { label: 'Hors horaire', color: '#FF9F0A' },
    paused: { label: 'En pause', color: '#8FA3C4' },
  };
  const statusInfo = statusMap[trackingStatus] || statusMap.active;
  const barWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]} pointerEvents="auto">
      <Pressable style={styles.flex} onPress={dismissNow} accessible={true} accessibilityRole="button" accessibilityLabel="Passer l'écran d'ouverture YourWay">
        <View pointerEvents="none" style={styles.topoRingA} />
        <View pointerEvents="none" style={styles.topoRingB} />
        <View pointerEvents="none" style={styles.topoRingC} />

        <SafeAreaView style={styles.safe}>
          <View style={styles.centerBlock}>
            <Animated.View style={[styles.logoWrap, { transform: [{ scale: scaleAnim }] }]}>
              <AppBrandMark size={98} />
            </Animated.View>
            <Text style={styles.title}>YourWay</Text>
            <Text style={styles.subtitle}>L’empreinte de vos journées</Text>

            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFill, { width: barWidth }]} />
            </View>
          </View>

          <View style={styles.bottomBlock}>
            <BlurView intensity={60} tint="dark" style={styles.accountPill}>
              <View style={[styles.avatar, isAuthenticated && styles.avatarGold]}>
                <Text style={styles.avatarText}>{isAuthenticated ? initials : 'iO'}</Text>
              </View>
              <Text style={styles.accountName} numberOfLines={1}>
                {isAuthenticated ? (user?.fullName || user?.email) : 'Mode local sur cet iPhone'}
              </Text>
              <View style={[styles.badge, isAuthenticated ? styles.badgeGold : styles.badgeLocal]}>
                <Text style={[styles.badgeText, isAuthenticated ? styles.badgeTextGold : styles.badgeTextLocal]}>
                  {isAuthenticated ? (user?.isDemo ? 'DÉMO' : 'PROTÉGÉ') : 'LOCAL'}
                </Text>
              </View>
            </BlurView>

            <View style={styles.footerMeta}>
              <Text style={styles.versionText}>v{appVersion}</Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: statusInfo.color }]} />
                <Text style={styles.statusText}>{statusInfo.label}</Text>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#070D19', zIndex: 999 },
  flex: { flex: 1 },
  safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 14 },
  topoRingA: { position: 'absolute', top: -80, right: -80, width: 340, height: 300, borderRadius: 160, borderWidth: 1.2, borderColor: 'rgba(143, 184, 255, 0.09)' },
  topoRingB: { position: 'absolute', top: -120, right: -120, width: 440, height: 390, borderRadius: 200, borderWidth: 1, borderColor: 'rgba(143, 184, 255, 0.06)' },
  topoRingC: { position: 'absolute', bottom: -90, left: -110, width: 380, height: 320, borderRadius: 170, borderWidth: 1, borderColor: 'rgba(46, 213, 152, 0.07)' },
  centerBlock: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logoWrap: { marginBottom: 20, shadowColor: '#2F8CFF', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 22 },
  title: { fontSize: 40, color: '#F7FAFF', letterSpacing: -0.8, ...(fonts.displayExtraBold ? { fontFamily: fonts.displayExtraBold } : { fontWeight: '800' }) },
  subtitle: { fontSize: 15, color: '#9EB1D1', marginTop: 6, marginBottom: 28 },
  progressTrack: { width: '74%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.10)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: '#2ED598' },
  bottomBlock: { gap: 18 },
  accountPill: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden',
    backgroundColor: 'rgba(15, 26, 46, 0.72)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#182742', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)' },
  avatarGold: { borderColor: '#F5B841', backgroundColor: '#132D54' },
  avatarText: { color: '#F7FAFF', fontSize: 13, fontWeight: '700' },
  accountName: { flex: 1, color: '#F7FAFF', fontSize: 15, fontWeight: '600' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1 },
  badgeGold: { backgroundColor: 'rgba(245, 184, 65, 0.16)', borderColor: 'rgba(245, 184, 65, 0.65)' },
  badgeLocal: { backgroundColor: 'rgba(47, 140, 255, 0.16)', borderColor: 'rgba(47, 140, 255, 0.45)' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  badgeTextGold: { color: '#F5B841' },
  badgeTextLocal: { color: '#79B6FF' },
  footerMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  versionText: { color: '#7A8FB3', fontSize: 12, fontWeight: '600', ...typography.tabular },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: '#C5D2E8', fontSize: 12, fontWeight: '600' },
});
