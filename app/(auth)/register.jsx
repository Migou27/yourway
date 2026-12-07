import React, { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, Alert, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';
import TopographicBackdrop from '../../src/components/TopographicBackdrop';
import AppBrandMark from '../../src/components/AppBrandMark';
import { useAuth } from '../../src/context/AuthContext';
import { typography } from '../../src/theme/tokens';
import { triggerLightHaptic, triggerSuccessHaptic } from '../../src/utils/haptics';

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { signUp, isAuthLoading } = useAuth();
  const router = useRouter();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const [fullName, setFullName] = useState('');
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

  const handleRegister = async () => {
    if (isAuthLoading) return;
    triggerLightHaptic();
    setErrorMsg(null);
    const { error, needsEmailConfirm } = await signUp(email, password, fullName);
    if (error) {
      setErrorMsg(error);
      return;
    }
    triggerSuccessHaptic();
    if (needsEmailConfirm) {
      Alert.alert(
        'Vérifiez votre boîte e-mail',
        'Votre compte chiffré est créé. Cliquez sur le lien de confirmation reçu par e-mail puis connectez-vous pour activer la sauvegarde Cloud.',
        [{ text: 'OK', onPress: () => router.replace('/(auth)/login') }]
      );
      return;
    }
    closeAuthModal();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <TopographicBackdrop />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessible={true} accessibilityRole="button" accessibilityLabel="Retour"
          >
            <Ionicons name="chevron-back" size={22} color={colors.primary} />
            <Text style={[styles.backText, { color: colors.primary }]}>Retour</Text>
          </Pressable>

          <View style={styles.brandWrap}><AppBrandMark size={48} /></View>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">Créer un compte</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Vos déplacements sont chiffrés sur votre iPhone avant toute sauvegarde : vous seul pouvez les consulter.
          </Text>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder || colors.separator }]}>
            {Boolean(errorMsg) && (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerLight }]} accessible={true} accessibilityRole="alert">
                <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Nom complet</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              placeholder="Alex Martin"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              value={fullName}
              onChangeText={setFullName}
              accessible={true} accessibilityLabel="Champ nom complet" testID="register-name-input"
            />

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Adresse e-mail</Text>
            <TextInput
              ref={emailRef}
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              placeholder="alex@ynov.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={email}
              onChangeText={setEmail}
              accessible={true} accessibilityLabel="Champ adresse e-mail" testID="register-email-input"
            />

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Mot de passe (6 caractères min.)</Text>
            <View style={[styles.passwordWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <TextInput
                ref={passwordRef}
                style={[styles.passwordInput, { color: colors.text }]}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                returnKeyType="done"
                onSubmitEditing={handleRegister}
                value={password}
                onChangeText={setPassword}
                accessible={true} accessibilityLabel="Champ mot de passe" testID="register-password-input"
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
              onPress={handleRegister}
              disabled={isAuthLoading}
              accessible={true} accessibilityRole="button" accessibilityLabel="Valider la création du compte" testID="register-submit-button"
              style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.primary, opacity: pressed || isAuthLoading ? 0.75 : 1 }]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.onPrimary || '#FFFFFF' }]}>{isAuthLoading ? 'Création...' : 'Créer mon compte'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
  backButton: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginBottom: 10 },
  backText: { fontSize: 16, fontWeight: '600', marginLeft: 4 },
  brandWrap: { marginBottom: 12 },
  title: { ...typography.largeTitle, fontSize: 28, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  card: { borderRadius: 20, borderCurve: 'continuous', padding: 18, borderWidth: 1 },
  errorBox: { padding: 12, borderRadius: 10, marginBottom: 14 },
  errorText: { fontSize: 13, fontWeight: '600' },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, marginBottom: 14 },
  passwordWrap: { minHeight: 46, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  passwordInput: { flex: 1, minHeight: 46, paddingHorizontal: 14, fontSize: 15 },
  eyeBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  primaryButton: { minHeight: 48, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
