import React, { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import AppBrandMark from '../../src/components/AppBrandMark';
import { useAuth } from '../../src/context/AuthContext';
import { useTracking } from '../../src/context/TrackingContext';
import { typography } from '../../src/theme/tokens';
import { triggerLightHaptic, triggerSuccessHaptic } from '../../src/utils/haptics';

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn, signInWithDemo, isAuthLoading } = useAuth();
  const { restoreFromCloud } = useTracking();
  const router = useRouter();
  const passwordRef = useRef(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const closeAuthModal = () => {
    if (typeof router.canDismiss === 'function' && router.canDismiss()) {
      router.dismissAll();
      return;
    }
    router.replace('/(tabs)');
  };

  const handleLogin = async () => {
    if (isAuthLoading) return;
    triggerLightHaptic();
    setErrorMsg(null);
    const { error, user } = await signIn(email, password);
    if (error) {
      setErrorMsg(error);
      return;
    }
    if (user?.id && !user.isDemo && typeof restoreFromCloud === 'function') {
      restoreFromCloud(user.id).catch(() => {});
    }
    triggerSuccessHaptic();
    closeAuthModal();
  };

  const handleDemoLogin = async () => {
    if (isAuthLoading) return;
    triggerSuccessHaptic();
    setErrorMsg(null);
    await signInWithDemo();
    closeAuthModal();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <TopographicBackdrop />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => router.back()}
            accessible={true} accessibilityRole="button" accessibilityLabel="Fermer l'écran de connexion"
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </Pressable>

          <View style={styles.headerSection}>
            <View style={styles.brandWrap}><AppBrandMark size={62} /></View>
            <Text style={[styles.appTitle, { color: colors.text }]} accessibilityRole="header">Connexion</Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Retrouvez vos parcours sauvegardés, votre historique mensuel et vos lignes habituelles.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
            {Boolean(errorMsg) && (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerLight }]} accessible={true} accessibilityRole="alert">
                <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Adresse e-mail</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              placeholder="exemple@ynov.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={email}
              onChangeText={setEmail}
              accessible={true} accessibilityLabel="Champ adresse e-mail" testID="login-email-input"
            />

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Mot de passe</Text>
            <View style={[styles.passwordWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <TextInput
                ref={passwordRef}
                style={[styles.passwordInput, { color: colors.text }]}
                placeholder="Votre mot de passe"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                autoComplete="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                value={password}
                onChangeText={setPassword}
                accessible={true} accessibilityLabel="Champ mot de passe" testID="login-password-input"
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                accessible={true} accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                style={styles.eyeBtn}
              >
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={isAuthLoading}
              accessible={true} accessibilityRole="button" accessibilityLabel="Se connecter à YourWay" testID="login-submit-button"
              style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.primary, opacity: pressed || isAuthLoading ? 0.75 : 1 }]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.onPrimary || '#FFFFFF' }]}>{isAuthLoading ? 'Connexion...' : 'Se connecter'}</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.separator }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>OU</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.separator }]} />
            </View>

            <Pressable
              onPress={handleDemoLogin}
              accessible={true} accessibilityRole="button" accessibilityLabel="Connexion avec le compte de démo" testID="demo-login-button"
              style={({ pressed }) => [styles.demoButton, { backgroundColor: colors.primaryLight, borderColor: colors.primary, opacity: pressed ? 0.75 : 1 }]}
            >
              <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
              <Text style={[styles.demoButtonText, { color: colors.primary }]}>Connexion avec le compte de démo</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => router.push('/(auth)/register')}
            accessible={true} accessibilityRole="button" accessibilityLabel="Créer un nouveau compte" testID="go-to-register-button"
            style={styles.switchAuthButton}
          >
            <Text style={[styles.switchAuthText, { color: colors.textSecondary }]}>
              Pas encore de compte ? <Text style={{ color: colors.primary, fontWeight: '700' }}>Créer un compte</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
  closeBtn: { minWidth: 44, minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center', alignItems: 'center' },
  headerSection: { alignItems: 'center', marginBottom: 22 },
  brandWrap: { marginBottom: 14 },
  appTitle: { ...typography.largeTitle, fontSize: 28 },
  appSubtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 14, lineHeight: 20 },
  card: { borderRadius: 20, borderCurve: 'continuous', padding: 18, borderWidth: 1 },
  errorBox: { padding: 12, borderRadius: 10, marginBottom: 14 },
  errorText: { fontSize: 13, fontWeight: '600' },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, marginBottom: 14 },
  passwordWrap: { minHeight: 46, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  passwordInput: { flex: 1, minHeight: 46, paddingHorizontal: 14, fontSize: 15 },
  eyeBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  primaryButton: { minHeight: 48, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 14 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: 12, fontSize: 12, fontWeight: '600' },
  demoButton: { minHeight: 48, borderRadius: 12, borderCurve: 'continuous', borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
  demoButtonText: { fontSize: 15, fontWeight: '700' },
  switchAuthButton: { minHeight: 44, marginTop: 18, justifyContent: 'center', alignItems: 'center' },
  switchAuthText: { fontSize: 14 },
});
