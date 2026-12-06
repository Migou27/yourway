import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/tokens';

/**
 * Surface Liquid Glass signature YourWay :
 * dégradé interne translucide, reflet spéculaire en bord supérieur,
 * et variante "gold" avec aura dorée discrète (carte Passeport).
 */
export default function GlassCard({
  children,
  variant = 'default',
  borderRadius = radius.xl,
  style,
  contentStyle,
}) {
  const { colors, isDark } = useTheme();
  const isGold = variant === 'gold';

  const gradientColors = isGold
    ? (colors.goldCardGradient || (isDark
        ? ['rgba(94, 70, 28, 0.62)', 'rgba(19, 30, 50, 0.90)', 'rgba(12, 20, 36, 0.95)']
        : ['rgba(254, 243, 214, 0.94)', 'rgba(255, 255, 255, 0.96)', 'rgba(250, 247, 240, 0.95)']))
    : (colors.cardGradient || (isDark
        ? ['rgba(22, 36, 62, 0.84)', 'rgba(12, 21, 38, 0.90)']
        : ['rgba(255, 255, 255, 0.96)', 'rgba(246, 250, 255, 0.90)']));

  const borderColor = isGold
    ? (colors.goldBorder || 'rgba(245, 184, 65, 0.55)')
    : (colors.glassBorder || colors.separator);

  const topSheenColor = isGold
    ? (isDark ? 'rgba(245, 184, 65, 0.55)' : 'rgba(154, 91, 0, 0.35)')
    : (colors.specHighlight || (isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.9)'));

  return (
    <View
      style={[
        styles.shadowOuter,
        {
          borderRadius,
          shadowOpacity: isDark ? (isGold ? 0.36 : 0.28) : 0.08,
          shadowColor: isGold && isDark ? '#F5B841' : '#000000',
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
