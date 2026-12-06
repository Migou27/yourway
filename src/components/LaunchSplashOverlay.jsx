import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Animated, Pressable, Modal, AccessibilityInfo, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import TopographicBackdrop from './TopographicBackdrop';
import AppBrandMark from './AppBrandMark';
import { useAuth } from '../context/AuthContext';
import { useTracking } from '../context/TrackingContext';
import { fonts, radius, typography } from '../theme/tokens';

const SPLASH_DURATION_MS = 1850;
const IS_JEST = process.env.JEST_WORKER_ID !== undefined;

/**
 * Écran d'ouverture animé (Title Screen Atlas Nocturne) — 1,85 s en Modal overFullScreen,
 * fond topographique SVG, barre Cobalt -> Émeraude 100 % native driver, pill Liquid Glass.
 */
export default function LaunchSplashOverlay() {
  const { user, isAuthenticated } = useAuth();
  const { trackingStatus } = useTracking();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(!IS_JEST);
  const [trackWidth, setTrackWidth] = useState(260);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const dismissedRef = useRef(false);

  const dismissNow = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    Animated.timing(fadeAnim, { toValue: 0, duration: 280, useNativeDriver: true }).start(() => setVisible(false));
  }, [fadeAnim]);

  useEffect(() => {
    if (!visible) return undefined;
    let timer = null;
    let rafId = null;
    const startIntro = (dur) => {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 65, useNativeDriver: true }),
        Animated.timing(progressAnim, { toValue: 1, duration: dur - 240, useNativeDriver: true }),
      ]).start();
      timer = setTimeout(dismissNow, dur);
    };
    rafId = requestAnimationFrame(() => {
      AccessibilityInfo.isReduceMotionEnabled?.()
        .then((reduced) => startIntro(reduced ? 800 : SPLASH_DURATION_MS))
        .catch(() => startIntro(SPLASH_DURATION_MS));
    });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
    };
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
  const fillTranslateX = progressAnim.interpolate({ inputRange: [0, 1], outputRange: [-trackWidth, 0] });

  return (
    <Modal visible={visible} transparent animationType="none" presentationStyle="overFullScreen" statusBarTranslucent>
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <TopographicBackdrop forceDark={true} />
        <Pressable
          style={[styles.safe, { paddingTop: Math.max(24, insets.top + 12), paddingBottom: Math.max(24, insets.bottom + 14) }]}
          onPress={dismissNow}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Passer l'écran d'ouverture YourWay"
        >
          <View style={styles.centerBlock}>
            <Animated.View style={[styles.logoFrame, { transform: [{ scale: scaleAnim }] }]}>
              <AppBrandMark size={108} />
            </Animated.View>
            <Text style={styles.title}>YourWay</Text>
            <Text style={styles.subtitle}>L’empreinte de vos journées</Text>

            <View
              style={styles.progressTrack}
              onLayout={(e) => { if (e.nativeEvent.layout.width > 0) setTrackWidth(e.nativeEvent.layout.width); }}
            >
              <Animated.View style={[styles.progressFillWrap, { transform: [{ translateX: fillTranslateX }] }]}>
                <LinearGradient colors={['#2F8CFF', '#2ED598']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.progressGradient} />
              </Animated.View>
            </View>
          </View>

          <View style={styles.bottomBlock}>
            <View style={styles.pillShadow}>
              <BlurView intensity={65} tint="dark" style={styles.accountPill}>
                <LinearGradient
                  colors={['rgba(255, 255, 255, 0.14)', 'rgba(18, 30, 54, 0.72)']}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View pointerEvents="none" style={styles.pillTopSheen} />
                <View style={[styles.avatar, isAuthenticated && styles.avatarGold]}>
                  <Text style={styles.avatarText}>{isAuthenticated ? initials : 'YW'}</Text>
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
            </View>

            <View style={styles.footerMeta}>
              <Text style={styles.versionText}>v{appVersion}</Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: statusInfo.color, shadowColor: statusInfo.color }]} />
                <Text style={styles.statusText}>{statusInfo.label}</Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#050A14' },
  safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 24 },
  centerBlock: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logoFrame: {
    marginBottom: 22, padding: 2, borderRadius: 28, borderCurve: 'continuous',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#2F8CFF', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 26,
  },
  title: { fontSize: 44, color: '#F7FAFF', letterSpacing: -1, ...(fonts.displayExtraBold ? { fontFamily: fonts.displayExtraBold } : { fontWeight: '800' }) },
  subtitle: { fontSize: 16, color: '#9EB1D1', marginTop: 6, marginBottom: 30, letterSpacing: -0.2 },
  progressTrack: { width: '78%', height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.11)', overflow: 'hidden' },
  progressFillWrap: { width: '100%', height: '100%' },
  progressGradient: { width: '100%', height: '100%', borderRadius: 3 },
  bottomBlock: { gap: 22 },
  pillShadow: { shadowColor: '#000000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.35, shadowRadius: 18 },
  accountPill: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11,
    borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  pillTopSheen: { position: 'absolute', top: 0, left: 26, right: 26, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.42)' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#0E192D', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.24)' },
  avatarGold: { borderColor: '#F5B841', backgroundColor: '#122647' },
  avatarText: { color: '#F7FAFF', fontSize: 14, fontWeight: '700' },
  accountName: { flex: 1, color: '#F7FAFF', fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  badge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1 },
  badgeGold: { backgroundColor: 'rgba(245, 184, 65, 0.16)', borderColor: 'rgba(245, 184, 65, 0.72)' },
  badgeLocal: { backgroundColor: 'rgba(47, 140, 255, 0.16)', borderColor: 'rgba(47, 140, 255, 0.5)' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  badgeTextGold: { color: '#F5B841' },
  badgeTextLocal: { color: '#79B6FF' },
  footerMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  versionText: { color: '#7A8FB3', fontSize: 13, fontWeight: '600', ...typography.tabular },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 8, height: 8, borderRadius: 4, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 6 },
  statusText: { color: '#C5D2E8', fontSize: 13, fontWeight: '600' },
});
