import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

/**
 * Contrôle segmenté Liquid Glass (façon maquettes Mon activité & Paramètres) :
 * capsule translucide et pilule active vitrée avec reflet spéculaire supérieur.
 */
export default function SegmentedControl({ options = [], selectedKey, onSelect, accessibilityLabel }) {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: isDark ? 'rgba(9, 17, 32, 0.72)' : colors.surfaceSecondary,
          borderColor: colors.glassBorder || colors.separator,
        },
      ]}
      accessible={true}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((opt) => {
        const selected = selectedKey === opt.key;
        return (
          <Pressable
            key={opt.key}
            onPress={() => { triggerSelectionHaptic(); onSelect(opt); }}
            accessible={true}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={opt.accessibilityLabel || opt.label}
            testID={opt.testID}
            style={({ pressed }) => [styles.btnWrap, { opacity: pressed ? 0.85 : 1 }]}
          >
            {selected ? (
              <LinearGradient
                colors={isDark ? ['rgba(255, 255, 255, 0.24)', 'rgba(120, 148, 194, 0.20)'] : ['#FFFFFF', '#F3F7FD']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={[styles.btn, styles.btnSelected, { borderColor: isDark ? 'rgba(255, 255, 255, 0.26)' : 'rgba(15, 26, 46, 0.10)' }]}
              >
                {Boolean(opt.locked) && <Ionicons name="lock-closed" size={11} color={colors.textMuted} />}
                {Boolean(opt.icon) && !opt.locked && (
                  <Ionicons name={opt.icon} size={15} color={isDark ? '#F7FAFF' : colors.primary} />
                )}
                <Text style={[styles.label, { color: isDark ? '#F7FAFF' : colors.primary, fontWeight: '700' }]} numberOfLines={1}>
                  {opt.label}
                </Text>
              </LinearGradient>
            ) : (
              <View style={styles.btn}>
                {Boolean(opt.locked) && <Ionicons name="lock-closed" size={11} color={colors.textMuted} />}
                {Boolean(opt.icon) && !opt.locked && (
                  <Ionicons name={opt.icon} size={15} color={colors.textSecondary} />
                )}
                <Text style={[styles.label, { color: colors.textSecondary, fontWeight: '500' }]} numberOfLines={1}>
                  {opt.label}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderRadius: radius.pill, borderCurve: 'continuous', borderWidth: 1, padding: 4, gap: 4 },
  btnWrap: { flex: 1 },
  btn: {
    minHeight: 44, borderRadius: radius.pill, borderCurve: 'continuous',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 8,
  },
  btnSelected: { borderWidth: 1 },
  label: { fontSize: 13, ...typography.tabular },
});
