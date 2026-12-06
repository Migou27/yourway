import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { radius, typography } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

/**
 * Contrôle segmenté iOS unifié, partagé entre Mon activité, Mes règles, Paramètres et Transports.
 */
export default function SegmentedControl({ options = [], selectedKey, onSelect, accessibilityLabel }) {
  const { colors } = useTheme();

  return (
    <View
      style={[styles.bar, { backgroundColor: colors.surfaceSecondary, borderColor: colors.glassBorder || colors.separator }]}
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
            style={[styles.btn, selected && { backgroundColor: colors.card }]}
          >
            {Boolean(opt.locked) && <Ionicons name="lock-closed" size={11} color={colors.textMuted} />}
            {Boolean(opt.icon) && !opt.locked && (
              <Ionicons name={opt.icon} size={15} color={selected ? colors.primary : colors.textSecondary} />
            )}
            <Text
              style={[
                styles.label,
                { color: selected ? colors.primary : colors.textSecondary, fontWeight: selected ? '700' : '500' },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 1, padding: 3, gap: 3 },
  btn: {
    flex: 1, minHeight: 44, borderRadius: radius.sm, borderCurve: 'continuous',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 6,
  },
  label: { fontSize: 13, ...typography.tabular },
});
