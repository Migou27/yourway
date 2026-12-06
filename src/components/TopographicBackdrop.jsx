import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';

const TOPO_DARK = require('../../assets/topo-dark.png');
const TOPO_LIGHT = require('../../assets/topo-light.png');

/**
 * Fond signature Atlas Nocturne : dégradé bleu nuit profond + vraies courbes
 * de niveau topographiques organiques Retina + lueurs Cobalt / Émeraude.
 */
export default function TopographicBackdrop({ forceDark = false }) {
  const { colors, isDark: themeDark } = useTheme();
  const isDark = forceDark || themeDark;

  const bgGradient = forceDark
    ? ['#050A14', '#0A162D', '#060C18']
    : (colors.bgGradient || (isDark ? ['#050A14', '#0A162D', '#060C18'] : ['#EDF3FB', '#F4F7FC', '#E7EFFA']));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={bgGradient} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <Image
        source={isDark ? TOPO_DARK : TOPO_LIGHT}
        style={styles.topoImg}
        resizeMode="cover"
        accessible={false}
      />
      <LinearGradient
        colors={isDark ? ['rgba(47, 140, 255, 0.14)', 'rgba(47, 140, 255, 0)', 'rgba(46, 213, 152, 0.08)'] : ['rgba(0, 87, 217, 0.13)', 'rgba(255, 255, 255, 0.10)', 'rgba(11, 122, 88, 0.10)']}
        start={{ x: 0.85, y: 0 }}
        end={{ x: 0.15, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topoImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
});
