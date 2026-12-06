import { getActivePalette, ACTIVE_PALETTE_KEY, PALETTES } from './palettes';

const active = getActivePalette(ACTIVE_PALETTE_KEY);

export const lightColors = active.light;
export const darkColors = active.dark;
export { ACTIVE_PALETTE_KEY, PALETTES, getActivePalette };
