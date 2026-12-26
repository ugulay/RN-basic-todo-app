import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { storage } from '../progress';
import { dark, light, type Colors } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'settings.theme';

interface Theme {
  colors: Colors;
  scheme: 'light' | 'dark';
  preference: ThemePreference;
  setPreference(p: ThemePreference): void;
}

const ThemeContext = createContext<Theme | null>(null);

const readPreference = (): ThemePreference => {
  const v = storage.getString(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setState] = useState(readPreference);
  const scheme =
    preference === 'system'
      ? system === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const value = useMemo<Theme>(
    () => ({
      colors: scheme === 'dark' ? dark : light,
      scheme,
      preference,
      setPreference: p => {
        storage.set(KEY, p);
        setState(p);
      },
    }),
    [scheme, preference],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme needs ThemeProvider');
  }
  return theme;
}

/** Builds a stylesheet from the current colors, once per theme change. */
export function useStyles<T>(factory: (c: Colors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
