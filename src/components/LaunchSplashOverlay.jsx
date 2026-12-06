import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Animated, Pressable, Modal, AccessibilityInfo, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import TopographicBackdrop from './TopographicBackdrop';
import LiquidGlassSurface from './LiquidGlassSurface';
import AppBrandMark from './AppBrandMark';
import { useAuth } from '../context/AuthContext';
import { useTracking } from '../context/TrackingContext';
import { fonts, radius, typography } from '../theme/tokens';

const SPLASH_DURATION_MS = 1750;
const IS_JEST = process.env.JEST_WORKER_ID !== undefined;

/**
 * Écran d'ouverture cinématique YourWay (sans barre de progression) :
 * ondes GPS Cobalt/Émeraude autour de l'emblème, révélation Outfit unifiée
 * et pill compte en vrai Liquid Glass natif. Auto-dismiss ~1,75 s ou tap.
 */
export default function LaunchSplashOverlay() {
  const { user, isAuthenticated } = useAuth();
  const { trackingStatus } = useTracking();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(!IS_JEST);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.84)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textY = useRef(new Animated.Value(14)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const bottomOpacity = useRef(new Animated.Value(0)).current;
  const pulseA = useRef(new Animated.Value(0)).current;
  const pulseB = useRef(new Animated.Value(0)).current;
  const dismissedRef = useRef(false);

  const dismissNow = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setVisible(false));
  }, [fadeAnim]);

  useEffect(() => {
    if (!visible) return undefined;
    let timer = null;
    let rafId = null;

    const runIntro = (reduced) => {
      const dur = reduced ? 800 : SPLASH_DURATION_MS;
      if (reduced) {
        logoScale.setValue(1); logoOpacity.setValue(1);
        textY.setValue(0); textOpacity.setValue(1); bottomOpacity.setValue(1);
        timer = setTimeout(dismissNow, dur);
        return;
      }
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 360, useNativeDriver: true }),
        Animated.timing(pulseA, { toValue: 1, duration: 1250, useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(220),
          Animated.timing(pulseB, { toValue: 1, duration: 1250, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(140),
          Animated.parallel([
            Animated.timing(textOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
            Animated.timing(textY, { toValue: 0, duration: 420, useNativeDriver: true }),
          ]),
        ]),
        Animated.sequence([
          Animated.delay(260),
          Animated.timing(bottomOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
        ]),
      ]).start();
      timer = setTimeout(dismissNow, dur);
    };

    rafId = requestAnimationFrame(() => {
      AccessibilityInfo.isReduceMotionEnabled?.()
        .then((reduced) => runIntro(Boolean(reduced)))
        .catch(() => runIntro(false));
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
    };
  }, [visible, dismissNow, logoScale, logoOpacity, textY, textOpacity, bottomOpacity, pulseA, pulseB]);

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

  const waveStyle = (anim, color) => ({
    borderColor: color,
    opacity: anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.55, 0] }),
    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 2.25] }) }],
  });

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
            <View style={styles.emblemStage}>
              <Animated.View pointerEvents="none" style={[styles.pulseRing, waveStyle(pulseA, '#2F8CFF')]} />
              <Animated.View pointerEvents="none" style={[styles.pulseRing, waveStyle(pulseB, '#2ED598')]} />
              <Animated.View style={[styles.logoFrame, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
                <AppBrandMark size={108} />
              </Animated.View>
            </View>

            <Animated.View style={[styles.titleBlock, { opacity: textOpacity, transform: [{ translateY: textY }] }]}>
              <Text style={styles.title}>YourWay</Text>
              <Text style={styles.subtitle}>L’empreinte de vos journées</Text>
            </Animated.View>
          </View>

          <Animated.View style={[styles.bottomBlock, { opacity: bottomOpacity }]}>
            <LiquidGlassSurface forceDark={true} glassEffectStyle="regular" style={styles.accountPill}>
              <View style={[styles.avatar, isAuthenticated && styles.avatarActive]}>
                <Text style={styles.avatarText}>{isAuthenticated ? initials : 'YW'}</Text>
              </View>
              <Text style={styles.accountName} numberOfLines={1}>
                {isAuthenticated ? (user?.fullName || user?.email) : 'Mode local sur cet iPhone'}
              </Text>
              <View style={[styles.badge, isAuthenticated ? styles.badgeActive : styles.badgeLocal]}>
                <Text style={[styles.badgeText, isAuthenticated ? styles.badgeTextActive : styles.badgeTextLocal]}>
                  {isAuthenticated ? (user?.isDemo ? 'DÉMO' : 'PROTÉGÉ') : 'LOCAL'}
                </Text>
              </View>
            </LiquidGlassSurface>

            <View style={styles.footerMeta}>
              <Text style={styles.versionText}>v{appVersion}</Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: statusInfo.color, shadowColor: statusInfo.color }]} />
                <Text style={styles.statusText}>{statusInfo.label}</Text>
              </View>
            </View>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#050A14' },
  safe: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 24 },
  centerBlock: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emblemStage: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  pulseRing: { position: 'absolute', width: 112, height: 112, borderRadius: 56, borderWidth: 1.5 },
  logoFrame: {
    padding: 2, borderRadius: 28, borderCurve: 'continuous',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#2F8CFF', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 24,
  },
  titleBlock: { alignItems: 'center' },
  title: {
    fontSize: 42, lineHeight: 50, color: '#F7FAFF', letterSpacing: -0.6, paddingHorizontal: 6,
    ...(fonts.displayBold ? { fontFamily: fonts.displayBold } : { fontWeight: '700' }),
  },
  subtitle: { fontSize: 16, lineHeight: 22, color: '#9EB1D1', marginTop: 4, letterSpacing: -0.1 },
  bottomBlock: { gap: 20 },
  accountPill: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.pill },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(14, 25, 45, 0.85)', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)' },
  avatarActive: { borderColor: '#2ED598', backgroundColor: 'rgba(18, 38, 71, 0.9)' },
  avatarText: { color: '#F7FAFF', fontSize: 14, fontWeight: '700' },
  accountName: { flex: 1, color: '#F7FAFF', fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  badge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1 },
  badgeActive: { backgroundColor: 'rgba(46, 213, 152, 0.16)', borderColor: 'rgba(46, 213, 152, 0.65)' },
  badgeLocal: { backgroundColor: 'rgba(47, 140, 255, 0.16)', borderColor: 'rgba(47, 140, 255, 0.5)' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  badgeTextActive: { color: '#2ED598' },
  badgeTextLocal: { color: '#79B6FF' },
  footerMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  versionText: { color: '#7A8FB3', fontSize: 13, fontWeight: '600', ...typography.tabular },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 8, height: 8, borderRadius: 4, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.9, shadowRadius: 6 },
  statusText: { color: '#C5D2E8', fontSize: 13, fontWeight: '600' },
});
