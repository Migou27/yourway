import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/context/ThemeContext';
import { useTracking } from '../src/context/TrackingContext';
import PermissionStepCard from '../src/components/PermissionStepCard';
import { startBackgroundLocationTracking, checkLocationPermissionsStatus } from '../src/services/locationTask';
import { requestNotificationPermissions, getNotificationPermissionStatus } from '../src/services/notificationService';
import { triggerLightHaptic, triggerSuccessHaptic } from '../src/utils/haptics';

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const { completeOnboarding, setNotificationsEnabled } = useTracking();
  const router = useRouter();
  const [locationLevel, setLocationLevel] = useState('denied');
  const [notifGranted, setNotifGranted] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([checkLocationPermissionsStatus(), getNotificationPermissionStatus()]).then(([locStatus, hasNotif]) => {
      if (!mounted) return;
      setLocationLevel(locStatus.level);
      setNotifGranted(Boolean(hasNotif));
    });
    return () => { mounted = false; };
  }, []);

  const handleRequestLocation = async () => {
    triggerLightHaptic();
    const res = await startBackgroundLocationTracking();
    setLocationLevel(res.level || (res.started ? 'when_in_use' : 'denied'));
    if (res.started) triggerSuccessHaptic();
  };

  const handleRequestNotifications = async () => {
    triggerLightHaptic();
    const granted = await requestNotificationPermissions();
    setNotifGranted(granted);
    setNotificationsEnabled(granted);
    if (granted) triggerSuccessHaptic();
  };

  const handleFinish = async () => {
    triggerSuccessHaptic();
    await completeOnboarding();
    router.replace('/(tabs)');
  };

  const isLocationGranted = locationLevel === 'always' || locationLevel === 'when_in_use';
  const locationStatusLabel = locationLevel === 'always' ? 'Toujours actif' : locationLevel === 'when_in_use' ? 'App active' : 'Requis';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroHeader}>
          <View style={[styles.brandIconWrap, { backgroundColor: colors.primary }]}>
            <Ionicons name="footsteps-outline" size={30} color="#FFFFFF" />
          </View>
          <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">Autorisations YourWay</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Retracez vos déplacements jour par jour et heure par heure, uniquement sur vos plages horaires autorisées.
          </Text>
        </View>

        <View style={[styles.privacyBanner, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <View style={styles.privacyRow}>
            <Ionicons name="phone-portrait-outline" size={20} color={colors.primary} />
            <Text style={[styles.privacyText, { color: colors.text }]}>Fonctionnement 100 % local sans création de compte obligatoire.</Text>
          </View>
          <View style={styles.privacyRow}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
            <Text style={[styles.privacyText, { color: colors.text }]}>Vos horaires et zones de non-suivi sont filtrés localement sur cet iPhone.</Text>
          </View>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]} accessibilityRole="header">AUTORISATIONS SYSTÈME</Text>

        <PermissionStepCard
          iconName="navigate-outline" title="Localisation en arrière-plan"
          statusLabel={locationStatusLabel} isGranted={isLocationGranted}
          description="Permet d’enregistrer votre tracé même écran verrouillé, uniquement pendant vos heures actives."
          actionLabel={isLocationGranted ? 'Localisation configurée' : 'Autoriser la localisation'}
          onPressAction={handleRequestLocation} testID="onboarding-location-btn"
        />

        <PermissionStepCard
          iconName="notifications-outline" title="Notifications de suivi"
          statusLabel={notifGranted ? 'Activées' : 'Optionnel'} isGranted={notifGranted}
          description="Vous informe de la mise en pause automatique dans une zone privée ou d’un trajet transport reconstitué."
          actionLabel={notifGranted ? 'Notifications activées' : 'Autoriser les notifications'}
          onPressAction={handleRequestNotifications} testID="onboarding-notifications-btn"
        />

        <Pressable
          onPress={handleFinish}
          accessible={true} accessibilityRole="button" accessibilityLabel="Continuer vers YourWay" testID="onboarding-continue-btn"
          style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
        >
          <Text style={styles.primaryButtonText}>Continuer vers YourWay</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 32 },
  heroHeader: { marginBottom: 18 },
  brandIconWrap: { width: 58, height: 58, borderRadius: 16, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  largeTitle: { fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: 6 },
  privacyBanner: { borderRadius: 16, borderCurve: 'continuous', padding: 14, borderWidth: StyleSheet.hairlineWidth, gap: 10, marginBottom: 20 },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  privacyText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  sectionHeader: { fontSize: 13, fontWeight: '500', letterSpacing: 0.4, marginBottom: 10, marginLeft: 4 },
  primaryButton: { minHeight: 50, borderRadius: 14, borderCurve: 'continuous', marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
