import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/tokens';

/**
 * Surface Liquid Glass signature YourWay :
 * dégradé interne translucide, reflet spéculaire en bord supérieur,
 * et variante "accent" (halo Cobalt/Émeraude pour la carte Compte).
 */
export default function GlassCard({
  children,
  variant = 'default',
  borderRadius = radius.xl,
  style,
  contentStyle,
}) {
  const { colors, isDark } = useTheme();
  const isAccent = variant === 'accent';

  const gradientColors = isAccent
    ? (colors.accentCardGradient || (isDark
        ? ['rgba(24, 58, 108, 0.72)', 'rgba(15, 28, 52, 0.90)', 'rgba(11, 24, 42, 0.94)']
        : ['rgba(222, 238, 255, 0.94)', 'rgba(255, 255, 255, 0.96)', 'rgba(235, 249, 244, 0.94)']))
    : (colors.cardGradient || (isDark
        ? ['rgba(22, 36, 62, 0.84)', 'rgba(12, 21, 38, 0.90)']
        : ['rgba(255, 255, 255, 0.96)', 'rgba(246, 250, 255, 0.90)']));

  const borderColor = isAccent
    ? (isDark ? 'rgba(47, 140, 255, 0.42)' : 'rgba(0, 87, 217, 0.24)')
    : (colors.glassBorder || colors.separator);

  const topSheenColor = isAccent
    ? (isDark ? 'rgba(120, 185, 255, 0.48)' : 'rgba(255, 255, 255, 0.98)')
    : (colors.specHighlight || (isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.95)'));

  return (
    <View
      style={[
        styles.shadowOuter,
        {
          borderRadius,
          shadowOpacity: isDark ? (isAccent ? 0.34 : 0.28) : (isAccent ? 0.18 : 0.13),
          shadowColor: isDark ? (isAccent ? '#1B6EF3' : '#000000') : '#0E2A5C',
        },
        style,
      ]}
    >
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.inner, { borderRadius, borderColor }, contentStyle]}
      >
        <View pointerEvents="none" style={[styles.topSheen, { backgroundColor: topSheenColor }]} />
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowOuter: {
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
  },
  inner: {
    borderWidth: 1,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    zIndex: 2,
  },
});
