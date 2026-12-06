import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import { useTheme } from '../context/ThemeContext';
import { radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

/**
 * Contrôle segmenté Liquid Glass natif iOS :
 * rail translucide et pilule active interactive en verre natif.
 */
export default function SegmentedControl({ options = [], selectedKey, onSelect, accessibilityLabel }) {
  const { colors, isDark } = useTheme();

  return (
    <LiquidGlassSurface
      glassEffectStyle="clear"
      style={styles.bar}
    >
      <View
        style={styles.row}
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
              style={({ pressed }) => [styles.btnWrap, { opacity: pressed ? 0.82 : 1 }]}
            >
              {selected ? (
                <LiquidGlassSurface
                  isInteractive={true}
                  glassEffectStyle="regular"
                  tintColor={isDark ? 'rgba(47, 140, 255, 0.24)' : 'rgba(255, 255, 255, 0.72)'}
                  style={styles.btn}
                >
                  {Boolean(opt.locked) && <Ionicons name="lock-closed" size={11} color={colors.textMuted} />}
                  {Boolean(opt.icon) && !opt.locked && (
                    <Ionicons name={opt.icon} size={15} color={isDark ? '#F7FAFF' : colors.primary} />
                  )}
                  <Text style={[styles.label, { color: isDark ? '#F7FAFF' : colors.primary, fontWeight: '700' }]} numberOfLines={1}>
                    {opt.label}
                  </Text>
                </LiquidGlassSurface>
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
    </LiquidGlassSurface>
  );
}

const styles = StyleSheet.create({
  bar: { borderRadius: radius.pill, padding: 4 },
  row: { flexDirection: 'row', gap: 4 },
  btnWrap: { flex: 1 },
  btn: {
    minHeight: 44, borderRadius: radius.pill, borderCurve: 'continuous',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 8,
  },
  label: { fontSize: 13, ...typography.tabular },
});
