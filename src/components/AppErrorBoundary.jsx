import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { lightColors, darkColors } from '../theme/colors';

export function ErrorFallbackView({ error, onRetry, isDark = false }) {
  const colors = isDark ? darkColors : lightColors;
  const details = error instanceof Error ? error.message : 'Une erreur inattendue est survenue.';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container} testID="app-error-boundary">
        <View style={[styles.iconBox, { backgroundColor: colors.dangerLight }]}>
          <Ionicons name="warning-outline" size={36} color={colors.danger} />
        </View>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          L’écran a rencontré un imprévu
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Vos trajets locaux restent enregistrés sur cet iPhone.
        </Text>
        <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={3}>
          {details}
        </Text>
        {typeof onRetry === 'function' && (
          <Pressable
            onPress={onRetry}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Recharger l'écran"
            testID="error-boundary-retry-btn"
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name="refresh" size={18} color="#FFFFFF" />
            <Text style={styles.retryText}>Recharger l’écran</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(_error) {
    // Intercepté proprement par l'ErrorBoundary sans faire planter l'app
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return <ErrorFallbackView error={this.state.error} onRetry={this.handleReset} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
  iconBox: { width: 72, height: 72, borderRadius: 22, borderCurve: 'continuous', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 8 },
  detail: { fontSize: 12, textAlign: 'center', marginBottom: 24 },
  retryBtn: { minHeight: 48, minWidth: 180, paddingHorizontal: 22, borderRadius: 14, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  retryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
