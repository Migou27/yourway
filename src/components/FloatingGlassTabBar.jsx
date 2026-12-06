import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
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
 * Barre d'onglets flottante Liquid Glass (façon Crunchyroll iOS),
 * compatible Expo Router 58 (emitter + navigateToTab) avec reflet spéculaire et lueur active.
 */
export default function FloatingGlassTabBar({ state, descriptors, emitter, navigateToTab, navigation, insets }) {
  const { colors, isDark } = useTheme();
  const safeInsets = useSafeAreaInsets();
  const bottomMargin = Math.max(12, (insets?.bottom ?? safeInsets?.bottom ?? 0) + 4);
  const routes = state?.routes || [];

  return (
    <View pointerEvents="box-none" style={[styles.outerWrap, { bottom: bottomMargin }]}>
      <View style={[styles.shadowWrap, { shadowOpacity: isDark ? 0.45 : 0.14 }]}>
        <BlurView
          intensity={90}
          tint={isDark ? 'dark' : 'light'}
          style={[styles.glassDock, { borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(15, 26, 46, 0.12)' }]}
        >
          <LinearGradient
            colors={isDark ? ['rgba(24, 38, 66, 0.78)', 'rgba(10, 18, 34, 0.88)'] : ['rgba(255, 255, 255, 0.90)', 'rgba(242, 247, 255, 0.84)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={[styles.topSheen, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.95)' }]} />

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
                style={({ pressed }) => [styles.tabBtn, { opacity: pressed ? 0.78 : 1 }]}
              >
                {isFocused && (
                  <LinearGradient
                    colors={isDark ? ['rgba(47, 140, 255, 0.28)', 'rgba(46, 213, 152, 0.12)'] : ['rgba(0, 87, 217, 0.14)', 'rgba(0, 87, 217, 0.05)']}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={[styles.activePillBg, { borderColor: isDark ? 'rgba(47, 140, 255, 0.35)' : 'rgba(0, 87, 217, 0.18)' }]}
                  />
                )}
                <Ionicons
                  name={isFocused ? iconMeta.active : iconMeta.inactive}
                  size={22}
                  color={isFocused ? colors.primary : colors.tabBarInactive}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: isFocused ? colors.primary : colors.tabBarInactive, fontWeight: isFocused ? '700' : '500' },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: { position: 'absolute', left: 16, right: 16, zIndex: 40 },
  shadowWrap: { borderRadius: 28, shadowColor: '#000000', shadowOffset: { width: 0, height: 10 }, shadowRadius: 22 },
  glassDock: {
    flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4,
    borderRadius: 28, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden',
  },
  topSheen: { position: 'absolute', top: 0, left: 26, right: 26, height: 1, zIndex: 2 },
  tabBtn: {
    flex: 1, minHeight: 54, borderRadius: radius.xl, borderCurve: 'continuous',
    justifyContent: 'center', alignItems: 'center', gap: 3, paddingHorizontal: 4, overflow: 'hidden',
  },
  activePillBg: { ...StyleSheet.absoluteFillObject, borderRadius: radius.xl, borderWidth: 1 },
  tabLabel: { fontSize: 11, letterSpacing: -0.1 },
});
