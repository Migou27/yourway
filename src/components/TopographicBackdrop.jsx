import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

/**
 * Arrière-plan topographique subtil (courbes de niveau géométriques ultra-légères)
 * assurant la continuité visuelle avec l'icône YourWay sur tous les écrans.
 */
export default function TopographicBackdrop() {
  const { colors, isDark } = useTheme();
  const line = colors.topoLine || (isDark ? 'rgba(143, 184, 255, 0.07)' : 'rgba(0, 87, 217, 0.06)');

  return (
    <View pointerEvents="none" style={styles.root} accessible={false}>
      <View style={[styles.ringTopA, { borderColor: line }]} />
      <View style={[styles.ringTopB, { borderColor: line }]} />
      <View style={[styles.ringTopC, { borderColor: line }]} />
      <View style={[styles.ringBotA, { borderColor: line }]} />
      <View style={[styles.ringBotB, { borderColor: line }]} />
      {isDark && <View style={[styles.glowTop, { backgroundColor: colors.primaryLight }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  ringTopA: { position: 'absolute', top: -110, right: -90, width: 320, height: 260, borderRadius: 150, borderWidth: 1.2 },
  ringTopB: { position: 'absolute', top: -140, right: -120, width: 410, height: 340, borderRadius: 190, borderWidth: 1 },
  ringTopC: { position: 'absolute', top: -70, left: -120, width: 280, height: 220, borderRadius: 130, borderWidth: 1 },
  ringBotA: { position: 'absolute', bottom: -90, left: -110, width: 360, height: 280, borderRadius: 165, borderWidth: 1.2 },
  ringBotB: { position: 'absolute', bottom: -130, right: -100, width: 340, height: 290, borderRadius: 160, borderWidth: 1 },
  glowTop: { position: 'absolute', top: -120, right: -80, width: 260, height: 260, borderRadius: 130, opacity: 0.24 },
});
