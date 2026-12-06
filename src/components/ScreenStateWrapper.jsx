import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Animated, Pressable, AccessibilityInfo, StyleSheet } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { triggerLightHaptic } from '../utils/haptics';

export default function ScreenStateWrapper({
  isLoading = false, isError = false, isEmpty = false, isOffline: isOfflineProp,
  errorMessage = 'Impossible de charger les données pour le moment.',
  emptyMessage = 'Aucun parcours enregistré sur cette période.',
  emptyActionLabel = 'Actualiser', onRetry, onEmptyAction, children,
}) {
  const { colors } = useTheme();
  const [networkOffline, setNetworkOffline] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const pulseAnim = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    let isMounted = true;
    let unsubscribe = null;
    try {
      if (NetInfo && typeof NetInfo.addEventListener === 'function') {
        unsubscribe = NetInfo.addEventListener((state) => {
          if (isMounted && state) setNetworkOffline(Boolean(state.isConnected === false || state.isInternetReachable === false));
        });
      }
      if (AccessibilityInfo && typeof AccessibilityInfo.isReduceMotionEnabled === 'function') {
        AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (isMounted) setReduceMotion(Boolean(enabled)); }).catch(() => {});
      }
    } catch (_err) {}
    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isLoading || reduceMotion) {
      pulseAnim.setValue(0.7);
      return undefined;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [isLoading, reduceMotion, pulseAnim]);

  const isOffline = isOfflineProp !== undefined ? Boolean(isOfflineProp) : networkOffline;

  if (isLoading) {
    return (
      <View
        style={[styles.skeletonScreen, { backgroundColor: colors.background }]}
        accessible={true} accessibilityRole="progressbar" accessibilityLabel="Chargement des données en cours"
        testID="screen-state-loading"
      >
        <Animated.View style={[styles.skeletonHeader, { backgroundColor: colors.surfaceSecondary, opacity: pulseAnim }]} />
        <Animated.View style={[styles.skeletonHero, { backgroundColor: colors.surfaceSecondary, opacity: pulseAnim }]} />
        <View style={styles.skeletonGrid}>
          <Animated.View style={[styles.skeletonMetric, { backgroundColor: colors.surfaceSecondary, opacity: pulseAnim }]} />
          <Animated.View style={[styles.skeletonMetric, { backgroundColor: colors.surfaceSecondary, opacity: pulseAnim }]} />
        </View>
        <Animated.View style={[styles.skeletonRow, { backgroundColor: colors.surfaceSecondary, opacity: pulseAnim }]} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]} testID="screen-state-error">
        <View style={[styles.iconCircle, { backgroundColor: colors.dangerLight }]}>
          <Ionicons name="alert-circle-outline" size={38} color={colors.danger} />
        </View>
        <Text style={[styles.stateTitle, { color: colors.text }]} accessibilityRole="header">Lecture interrompue</Text>
        <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>{errorMessage}</Text>
        {onRetry && (
          <Pressable
            onPress={() => { triggerLightHaptic(); onRetry(); }}
            accessible={true} accessibilityRole="button" accessibilityLabel="Réessayer" testID="screen-state-retry-button"
            style={({ pressed }) => [styles.actionButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
          >
            <Ionicons name="refresh" size={18} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Réessayer</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (isEmpty) {
    if (isOffline) {
      return (
        <View style={[styles.centerContainer, { backgroundColor: colors.background }]} testID="screen-state-offline-empty">
          <View style={[styles.iconCircle, { backgroundColor: colors.warningLight }]}>
            <Ionicons name="cloud-offline-outline" size={38} color={colors.warning} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.text }]} accessibilityRole="header">Mode hors-ligne</Text>
          <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>Aucune connexion réseau et aucun tracé en cache pour cette période.</Text>
          {onRetry && (
            <Pressable
              onPress={() => { triggerLightHaptic(); onRetry(); }}
              accessible={true} accessibilityRole="button" accessibilityLabel="Réessayer la connexion" testID="screen-state-offline-retry-button"
              style={({ pressed }) => [styles.actionButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={styles.actionButtonText}>Réessayer</Text>
            </Pressable>
          )}
        </View>
      );
    }

    const handleEmptyPress = onEmptyAction || onRetry;
    return (
      <View style={[styles.centerContainer, { backgroundColor: colors.background }]} testID="screen-state-empty">
        <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
          <Ionicons name="footsteps-outline" size={38} color={colors.primary} />
        </View>
        <Text style={[styles.stateTitle, { color: colors.text }]} accessibilityRole="header">Aucun déplacement</Text>
        <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>{emptyMessage}</Text>
        {handleEmptyPress && (
          <Pressable
            onPress={() => { triggerLightHaptic(); handleEmptyPress(); }}
            accessible={true} accessibilityRole="button" accessibilityLabel={emptyActionLabel} testID="screen-state-empty-action-button"
            style={({ pressed }) => [styles.actionButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
          >
            <Text style={styles.actionButtonText}>{emptyActionLabel}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  const bannerBg = colors.warningBannerBg || colors.warning;
  const bannerFg = colors.warningBannerText || '#FFFFFF';

  return (
    <View style={[styles.contentContainer, { backgroundColor: colors.background }]} testID="screen-state-content">
      {isOffline && (
        <View
          style={[styles.offlineBanner, { backgroundColor: bannerBg }]}
          accessible={true} accessibilityRole="alert"
          accessibilityLabel="Mode hors-ligne actif, lecture des données locales"
          testID="screen-state-offline-banner"
        >
          <Ionicons name="cloud-offline" size={16} color={bannerFg} />
          <Text style={[styles.offlineBannerText, { color: bannerFg }]}>Hors connexion · Vos parcours restent sur cet iPhone</Text>
        </View>
      )}
      <View style={styles.childrenWrapper}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  contentContainer: { flex: 1 },
  childrenWrapper: { flex: 1 },
  skeletonScreen: { flex: 1, paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  skeletonHeader: { width: '55%', height: 32, borderRadius: 10, borderCurve: 'continuous' },
  skeletonHero: { width: '100%', height: 220, borderRadius: 20, borderCurve: 'continuous' },
  skeletonGrid: { flexDirection: 'row', gap: 12 },
  skeletonMetric: { flex: 1, height: 92, borderRadius: 16, borderCurve: 'continuous' },
  skeletonRow: { width: '100%', height: 68, borderRadius: 14, borderCurve: 'continuous' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
  iconCircle: { width: 72, height: 72, borderRadius: 22, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  stateTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, textAlign: 'center', marginBottom: 8 },
  stateSubtitle: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 24 },
  actionButton: { minHeight: 44, minWidth: 140, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  offlineBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 16, gap: 8 },
  offlineBannerText: { fontSize: 13, fontWeight: '700' },
});
