/**
 * Design Tokens YourWay — Atlas Nocturne & Liquid Glass
 * (Grille 4pt, rayons continus iOS, police Outfit pour titres/chiffres + SF Pro corps).
 */
const IS_JEST = process.env.JEST_WORKER_ID !== undefined;

export const fonts = {
  displaySemiBold: IS_JEST ? undefined : 'Outfit_600SemiBold',
  displayBold: IS_JEST ? undefined : 'Outfit_700Bold',
  displayExtraBold: IS_JEST ? undefined : 'Outfit_800ExtraBold',
};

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
  lg: 20,
  xl: 24,
  pill: 999,
};

export const FLOATING_TAB_BAR_OFFSET = 104;

export const typography = {
  largeTitle: {
    fontSize: 32,
    ...(fonts.displayBold ? { fontFamily: fonts.displayBold } : { fontWeight: '800' }),
    letterSpacing: -0.5,
  },
  heroMetric: {
    fontSize: 30,
    ...(fonts.displayExtraBold ? { fontFamily: fonts.displayExtraBold } : { fontWeight: '800' }),
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 21,
    ...(fonts.displayBold ? { fontFamily: fonts.displayBold } : { fontWeight: '700' }),
    letterSpacing: -0.4,
  },
  headline: {
    fontSize: 16,
    ...(fonts.displaySemiBold ? { fontFamily: fonts.displaySemiBold } : { fontWeight: '600' }),
    letterSpacing: -0.2,
  },
  metricValue: {
    fontSize: 18,
    ...(fonts.displayBold ? { fontFamily: fonts.displayBold } : { fontWeight: '700' }),
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 21 },
  subhead: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '500' },
  sectionHeader: { fontSize: 12, fontWeight: '600', letterSpacing: 0.7 },
  tabular: { fontVariant: ['tabular-nums'] },
};
