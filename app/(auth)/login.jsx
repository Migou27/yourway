import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn, signInWithDemo, isAuthLoading } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    const { error } = await signIn(email, password);
    if (error) {
      setErrorMsg(error);
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg(null);
    await signInWithDemo();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerSection}>
            <View style={[styles.logoBadge, { backgroundColor: colors.primary }]}>
              <Ionicons name="navigate" size={34} color="#FFFFFF" />
            </View>
            <Text
              style={[styles.appTitle, { color: colors.text }]}
              accessibilityRole="header"
            >
              YourWay
            </Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Suivi d’activité en arrière-plan respectueux de votre vie privée
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text
              style={[styles.sectionTitle, { color: colors.text }]}
              accessibilityRole="header"
            >
              Connexion
            </Text>

            {errorMsg && (
              <View
                style={[styles.errorBox, { backgroundColor: colors.dangerLight }]}
                accessible={true}
                accessibilityRole="alert"
              >
                <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
              Adresse e-mail
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="exemple@ynov.com"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              accessible={true}
              accessibilityLabel="Champ adresse e-mail"
              testID="login-email-input"
            />

            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
              Mot de passe
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Votre mot de passe"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              accessible={true}
              accessibilityLabel="Champ mot de passe"
              testID="login-password-input"
            />

            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={handleLogin}
              disabled={isAuthLoading}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Se connecter à YourWay"
              testID="login-submit-button"
            >
              <Text style={styles.primaryButtonText}>
                {isAuthLoading ? 'Connexion...' : 'Se connecter'}
              </Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.separator }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>OU</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.separator }]} />
            </View>

            <TouchableOpacity
              style={[
                styles.demoButton,
                { backgroundColor: colors.primaryLight, borderColor: colors.primary },
              ]}
              onPress={handleDemoLogin}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Connexion avec le compte de démo"
              testID="demo-login-button"
            >
              <Ionicons name="sparkles" size={18} color={colors.primary} />
              <Text style={[styles.demoButtonText, { color: colors.primary }]}>
                Connexion avec le compte de démo
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.switchAuthButton}
            onPress={() => router.push('/(auth)/register')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Créer un nouveau compte"
            testID="go-to-register-button"
          >
            <Text style={[styles.switchAuthText, { color: colors.textSecondary }]}>
              Pas encore de compte ?{' '}
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                Créer un compte
              </Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  appTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  appSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
    lineHeight: 20,
  },
  card: {
    borderRadius: 18,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  errorBox: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 16,
  },
  primaryButton: {
    minHeight: 48,
    minWidth: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    fontWeight: '600',
  },
  demoButton: {
    minHeight: 48,
    minWidth: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  demoButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  switchAuthButton: {
    minHeight: 44,
    minWidth: 44,
    marginTop: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchAuthText: {
    fontSize: 14,
  },
});
