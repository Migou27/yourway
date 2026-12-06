import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import LiquidGlassSurface from './LiquidGlassSurface';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/tokens';
import { triggerSelectionHaptic } from '../utils/haptics';

const TAB_ICONS = {
  index: { active: 'navigate-circle', inactive: 'navigate-circle-outline', a11y: 'Onglet Accueil' },
  activity: { active: 'map', inactive: 'map-outline', a11y: 'Onglet Mon activité' },
  rules: { active: 'shield-checkmark', inactive: 'shield-checkmark-outline', a11y: 'Onglet Mes règles' },
  settings: { active: 'settings', inactive: 'settings-outline', a11y: 'Onglet Paramètres' },
};

/**
 * Barre d'onglets flottante Liquid Glass native iOS (façon Crunchyroll),
 * compatible Expo Router 58 (emitter + navigateToTab).
 */
export default function FloatingGlassTabBar({ state, descriptors, emitter, navigateToTab, navigation, insets }) {
  const { colors, isDark } = useTheme();
  const safeInsets = useSafeAreaInsets();
  const bottomMargin = Math.max(12, (insets?.bottom ?? safeInsets?.bottom ?? 0) + 4);
  const routes = state?.routes || [];

  return (
    <View pointerEvents="box-none" style={[styles.outerWrap, { bottom: bottomMargin }]}>
      <View style={[styles.shadowWrap, { shadowOpacity: isDark ? 0.36 : 0.14 }]}>
        <LiquidGlassSurface isInteractive={true} glassEffectStyle="regular" style={styles.glassDock}>
          {routes.map((route, idx) => {
            const descriptor = descriptors?.[route.key];
            if (!descriptor || descriptor.options?.hidden) return null;
            const { options = {} } = descriptor;
            const label = options.title || route.name;
            const isFocused = state.index === idx;
            const iconMeta = TAB_ICONS[route.name] || TAB_ICONS.index;

            const handlePress = () => {
              triggerSelectionHaptic();
              const event = emitter?.emit
                ? emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
                : navigation?.emit?.({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!isFocused && !event?.defaultPrevented) {
                if (typeof navigateToTab === 'function') navigateToTab(route.key);
                else if (typeof navigation?.navigate === 'function') navigation.navigate(route.name, route.params);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={handlePress}
                accessible={true}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={options.tabBarAccessibilityLabel || iconMeta.a11y}
                testID={`floating-tab-${route.name}`}
                style={({ pressed }) => [
                  styles.tabBtn,
                  isFocused && { backgroundColor: isDark ? 'rgba(47, 140, 255, 0.22)' : 'rgba(0, 87, 217, 0.14)' },
                  { opacity: pressed ? 0.78 : 1 },
                ]}
              >
                <Ionicons
                  name={isFocused ? iconMeta.active : iconMeta.inactive}
                  size={22}
                  color={isFocused ? colors.primary : (isDark ? '#D5E1F5' : colors.textSecondary)}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: isFocused ? colors.primary : (isDark ? '#D5E1F5' : colors.textSecondary), fontWeight: isFocused ? '700' : '500' },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </LiquidGlassSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: { position: 'absolute', left: 16, right: 16, zIndex: 40 },
  shadowWrap: { borderRadius: 30, shadowColor: '#000000', shadowOffset: { width: 0, height: 10 }, shadowRadius: 20 },
  glassDock: { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4, borderRadius: 30 },
  tabBtn: {
    flex: 1, minHeight: 54, borderRadius: radius.xl, borderCurve: 'continuous',
    justifyContent: 'center', alignItems: 'center', gap: 3, paddingHorizontal: 4,
  },
  tabLabel: { fontSize: 11, letterSpacing: -0.1 },
});
