/**
 * Design Tokens YourWay (Grille 4pt, rayons continus iOS, typographie Apple HIG).
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
};

export const typography = {
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5 },
  heroMetric: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  title: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
  headline: { fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 21 },
  subhead: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '500' },
  sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6 },
  tabular: { fontVariant: ['tabular-nums'] },
};

export const cardSurface = {
  borderRadius: radius.lg,
  borderCurve: 'continuous',
};
