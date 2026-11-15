import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

/**
 * Composant obligatoire gérant les 5 états d'écran de données :
 * 1. loading (chargement)
 * 2. error (erreur avec bouton de réessai)
 * 3. empty (aucune donnée sur la période / liste vide)
 * 4. offline (hors-ligne détecté par NetInfo ou prop isOffline, avec bannière ou écran dédié)
 * 5. content (contenu nominal)
 */
export default function ScreenStateWrapper({
  isLoading = false,
  isError = false,
  isEmpty = false,
  isOffline: isOfflineProp,
  errorMessage = 'Une erreur est survenue lors de la récupération des données.',
  emptyMessage = 'Aucun parcours enregistré sur cette période.',
  emptyActionLabel = 'Actualiser',
  onRetry,
  onEmptyAction,
  children,
}) {
  const { colors } = useTheme();
  const [networkOffline, setNetworkOffline] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe = null;

    try {
      if (NetInfo && typeof NetInfo.addEventListener === 'function') {
        unsubscribe = NetInfo.addEventListener((state) => {
          if (isMounted && state) {
            const disconnected = state.isConnected === false || state.isInternetReachable === false;
            setNetworkOffline(Boolean(disconnected));
          }
        });
      }
    } catch (_err) {
      // Fallback silencieux en environnement de test si NetInfo n'est pas disponible
    }

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const isOffline = isOfflineProp !== undefined ? Boolean(isOfflineProp) : networkOffline;

  // 1. État Loading
  if (isLoading) {
    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
        accessible={true}
        accessibilityRole="progressbar"
        accessibilityLabel="Chargement des données en cours"
        testID="screen-state-loading"
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.stateTitle, { color: colors.text }]}>
          Chargement en cours...
        </Text>
        <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>
          Synchronisation sécurisée de vos données YourWay
        </Text>
      </View>
    );
  }

  // 2. État Error
  if (isError) {
    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
        testID="screen-state-error"
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.dangerLight }]}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.danger} />
        </View>
        <Text
          style={[styles.stateTitle, { color: colors.text }]}
          accessibilityRole="header"
        >
          Erreur de chargement
        </Text>
        <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>
          {errorMessage}
        </Text>
        {onRetry && (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
            onPress={onRetry}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Réessayer"
            testID="screen-state-retry-button"
          >
            <Ionicons name="refresh" size={18} color="#FFFFFF" style={styles.buttonIcon} />
            <Text style={styles.actionButtonText}>Réessayer</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // 3. État Empty (ou Offline sans données en cache)
  if (isEmpty) {
    if (isOffline) {
      return (
        <View
          style={[styles.centerContainer, { backgroundColor: colors.background }]}
          testID="screen-state-offline-empty"
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.warningLight }]}>
            <Ionicons name="cloud-offline-outline" size={40} color={colors.warning} />
          </View>
          <Text
            style={[styles.stateTitle, { color: colors.text }]}
            accessibilityRole="header"
          >
            Mode hors-ligne
          </Text>
          <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>
            Aucune connexion Internet et aucune donnée en cache pour cet écran.
          </Text>
          {onRetry && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: colors.primary }]}
              onPress={onRetry}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Réessayer la connexion"
              testID="screen-state-offline-retry-button"
            >
              <Text style={styles.actionButtonText}>Réessayer</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    const handleEmptyPress = onEmptyAction || onRetry;

    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
        testID="screen-state-empty"
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
          <Ionicons name="map-outline" size={40} color={colors.primary} />
        </View>
        <Text
          style={[styles.stateTitle, { color: colors.text }]}
          accessibilityRole="header"
        >
          Aucune donnée disponible
        </Text>
        <Text style={[styles.stateSubtitle, { color: colors.textSecondary }]}>
          {emptyMessage}
        </Text>
        {handleEmptyPress && (
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
            onPress={handleEmptyPress}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={emptyActionLabel}
            testID="screen-state-empty-action-button"
          >
            <Text style={styles.actionButtonText}>{emptyActionLabel}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // 4 & 5. État Content (+ Bannière Offline si hors-ligne avec données en cache)
  return (
    <View
      style={[styles.contentContainer, { backgroundColor: colors.background }]}
      testID="screen-state-content"
    >
      {isOffline && (
        <View
          style={[styles.offlineBanner, { backgroundColor: colors.warning }]}
          accessible={true}
          accessibilityRole="alert"
          accessibilityLabel="Mode hors-ligne actif, lecture des données locales en cache"
          testID="screen-state-offline-banner"
        >
          <Ionicons name="cloud-offline" size={18} color="#FFFFFF" />
          <Text style={styles.offlineBannerText}>
            Hors-ligne — Affichage des données en cache local
          </Text>
        </View>
      )}
      <View style={styles.childrenWrapper}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
  },
  childrenWrapper: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  stateSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  actionButton: {
    minHeight: 44,
    minWidth: 140,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
  },
  offlineBannerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
