import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type Palette = {
  bg: string; surface: string; surfaceAlt: string;
  text: string; textMuted: string; border: string; borderStrong: string;
  primary: string; onPrimary: string; ok: string; danger: string; dangerSolid: string; blue: string; link: string;
  inputBg: string; shadow: string; overlay: string;
};

export const light: Palette = {
  bg: '#f4f5f7', surface: '#ffffff', surfaceAlt: '#f9fafb',
  text: '#111827', textMuted: '#667085', border: '#eceef2', borderStrong: '#d0d5dd',
  primary: '#f5a623', onPrimary: '#111827', ok: '#16a34a', danger: '#dc2626', dangerSolid: '#dc2626', blue: '#2563eb', link: '#1d4ed8',
  inputBg: '#ffffff', shadow: '#101828', overlay: 'rgba(17,24,39,0.9)',
};

export const dark: Palette = {
  bg: '#0f1115', surface: '#1a1d23', surfaceAlt: '#20242b',
  text: '#f3f4f6', textMuted: '#9aa3b2', border: '#2a2f38', borderStrong: '#3a404b',
  primary: '#f5a623', onPrimary: '#111827', ok: '#34d399', danger: '#f87171', dangerSolid: '#dc2626', blue: '#60a5fa', link: '#93c5fd',
  inputBg: '#1a1d23', shadow: '#000000', overlay: 'rgba(243,244,246,0.95)',
};

export type Scheme = 'light' | 'dark';
type Theme = { scheme: Scheme; isDark: boolean; colors: Palette };

const ThemeCtx = createContext<Theme>({ scheme: 'light', isDark: false, colors: light });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const value = useMemo<Theme>(() => ({ scheme, isDark: scheme === 'dark', colors: scheme === 'dark' ? dark : light }), [scheme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

/** Tamanho mínimo recomendado para alvos de toque (iOS 44pt / Android 48dp). */
export const HIT = 46;

export function makeUi(c: Palette) {
  return StyleSheet.create({
    screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: c.surface },
    title: { fontSize: 26, fontWeight: '700', marginBottom: 12, color: c.text },
    input: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: 12, padding: 14, fontSize: 16, backgroundColor: c.inputBg, color: c.text, minHeight: HIT },
    button: { backgroundColor: c.primary, paddingVertical: 15, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
    buttonText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
    disabled: { opacity: 0.5 },
    link: { textAlign: 'center', color: c.link, marginTop: 8 },
    row: { flexDirection: 'row', gap: 8 },
    chip: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center' },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, minHeight: HIT },
    chipText: { color: c.text },
    chipTextActive: { color: c.onPrimary, fontWeight: '700' },
    buttonSecondary: { borderWidth: 1, borderColor: c.borderStrong, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', backgroundColor: c.surface, minHeight: HIT, justifyContent: 'center' },
    buttonSecondaryText: { color: c.text, fontWeight: '600' },
    buttonDanger: { backgroundColor: c.dangerSolid, paddingVertical: 15, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
    buttonDangerText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
    card: {
      borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16, gap: 8, backgroundColor: c.surface,
      shadowColor: c.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
    },
    error: { color: c.danger },
    success: { color: c.ok },
    h2: { fontSize: 18, fontWeight: '700', marginTop: 8, color: c.text },
    muted: { color: c.textMuted },
    scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  });
}

/** Estilos compartilhados já no tema atual (substitui o antigo objeto estático `ui`). */
export function useUi() {
  const { colors } = useTheme();
  return useMemo(() => makeUi(colors), [colors]);
}
