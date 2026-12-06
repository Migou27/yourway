import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors } from '../theme/colors';

const THEME_STORAGE_KEY = '@yourway_theme_mode';

const ThemeContext = createContext({
  themeMode: 'system',
  isDark: false,
  colors: lightColors,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export function ThemeProvider({ children, initialThemeMode = null }) {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState(initialThemeMode || 'system');

  useEffect(() => {
    let isMounted = true;
    async function loadStoredTheme() {
      if (initialThemeMode) return;
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isMounted && (saved === 'light' || saved === 'dark' || saved === 'system')) {
          setThemeModeState(saved);
        }
      } catch (_err) {}
    }
    loadStoredTheme();
    return () => { isMounted = false; };
  }, [initialThemeMode]);

  const isDark = useMemo(() => {
    if (themeMode === 'system') return systemColorScheme === 'dark';
    return themeMode === 'dark';
  }, [themeMode, systemColorScheme]);

  const colors = isDark ? darkColors : lightColors;

  const setThemeMode = async (mode) => {
    setThemeModeState(mode);
    try { await AsyncStorage.setItem(THEME_STORAGE_KEY, mode); } catch (_err) {}
  };

  const toggleTheme = () => setThemeMode(isDark ? 'light' : 'dark');

  const value = useMemo(
    () => ({ themeMode, isDark, colors, toggleTheme, setThemeMode }),
    [themeMode, isDark, colors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
