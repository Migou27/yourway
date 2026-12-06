import React from 'react';
import { View, Image, StyleSheet } from 'react-native';

const APP_ICON = require('../../assets/icon.png');

/**
 * Emblème officiel YourWay (icône topographique Cobalt & Émeraude),
 * partagé de façon identique entre l'écran d'accueil iOS, Accueil, Connexion, Inscription et Autorisations.
 */
export default function AppBrandMark({ size = 40 }) {
  const radius = Math.round(size * 0.24);

  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: radius }]} accessible={false}>
      <Image source={APP_ICON} style={styles.img} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  img: {
    width: '100%',
    height: '100%',
  },
});
