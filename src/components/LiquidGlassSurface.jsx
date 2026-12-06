import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from '../context/ThemeContext';

const CAN_USE_NATIVE_GLASS = Platform.OS === 'ios' && typeof isLiquidGlassAvailable === 'function' && isLiquidGlassAvailable();

/**
 * Surface Liquid Glass native iOS 26+ (UIGlassEffect via expo-glass-effect),
 * avec repli automatique sur BlurView translucide sur iOS < 26 / Android / Jest.
 */
export default function LiquidGlassSurface({
  children,
  style,
  glassEffectStyle = 'regular',
  isInteractive = false,
  tintColor,
  forceDark = false,
}) {
  const { isDark: themeDark, colors } = useTheme();
  const isDark = forceDark || themeDark;

  if (CAN_USE_NATIVE_GLASS) {
    return (
      <GlassView
        glassEffectStyle={glassEffectStyle}
        isInteractive={isInteractive}
        colorScheme={isDark ? 'dark' : 'light'}
        tintColor={tintColor}
        style={[styles.base, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <BlurView
      intensity={65}
      tint={isDark ? 'dark' : 'light'}
      style={[
        styles.base,
        {
          backgroundColor: isDark ? 'rgba(16, 28, 50, 0.56)' : 'rgba(255, 255, 255, 0.62)',
          borderColor: colors.glassBorder || colors.separator,
          borderWidth: 1,
        },
        style,
      ]}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  base: {
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
