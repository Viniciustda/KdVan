import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type Palette = {
  bg: string; surface: string; surfaceAlt: string;
  text: string; textMuted: string; border: string; borderStrong: string;
  primary: string; onPrimary: string; ok: string; danger: string; dangerSolid: string; blue: string; link: string;
  inputBg: string; shadow: string; overlay: string;
  /** Fundos suaves para selos e destaques (o texto usa a cor forte correspondente). */
  primarySoft: string; okSoft: string; dangerSoft: string; blueSoft: string; mutedSoft: string;
  /** Texto legível sobre `primarySoft` (o amarelo puro some no fundo claro). */
  primaryText: string;
};

export const light: Palette = {
  bg: '#f3f4f7', surface: '#ffffff', surfaceAlt: '#f8f9fb',
  text: '#101828', textMuted: '#667085', border: '#e9ebf0', borderStrong: '#d0d5dd',
  primary: '#f5a623', onPrimary: '#1a1300', ok: '#15803d', danger: '#d92d20', dangerSolid: '#d92d20', blue: '#1d64d8', link: '#1d4ed8',
  inputBg: '#ffffff', shadow: '#101828', overlay: 'rgba(17,24,39,0.9)',
  primarySoft: '#fff4de', okSoft: '#e7f6ec', dangerSoft: '#fdecea', blueSoft: '#e8f0fd', mutedSoft: '#f0f1f4',
  primaryText: '#9a5b00',
};

export const dark: Palette = {
  bg: '#0e1014', surface: '#181b21', surfaceAlt: '#1f232a',
  text: '#f3f4f6', textMuted: '#9aa3b2', border: '#262b33', borderStrong: '#363c47',
  primary: '#f5a623', onPrimary: '#1a1300', ok: '#4ade80', danger: '#f87171', dangerSolid: '#dc2626', blue: '#60a5fa', link: '#93c5fd',
  inputBg: '#1f232a', shadow: '#000000', overlay: 'rgba(243,244,246,0.95)',
  primarySoft: '#3a2c10', okSoft: '#12301f', dangerSoft: '#3a1717', blueSoft: '#152640', mutedSoft: '#242830',
  primaryText: '#fbbf47',
};

/** Raios usados em todo o app (mantém a interface consistente). */
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export type Tone = 'ok' | 'danger' | 'info' | 'warn' | 'neutral';

/** Cor forte e fundo suave de cada tom (selos, ícones em círculo, avisos). */
export function toneColors(c: Palette, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'ok': return { fg: c.ok, bg: c.okSoft };
    case 'danger': return { fg: c.danger, bg: c.dangerSoft };
    case 'info': return { fg: c.blue, bg: c.blueSoft };
    case 'warn': return { fg: c.primaryText, bg: c.primarySoft };
    default: return { fg: c.textMuted, bg: c.mutedSoft };
  }
}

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
    title: { fontSize: 28, fontWeight: '800', marginBottom: 4, color: c.text, letterSpacing: -0.5 },
    input: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, padding: 14, fontSize: 16, backgroundColor: c.inputBg, color: c.text, minHeight: 50 },
    button: { backgroundColor: c.primary, paddingVertical: 15, paddingHorizontal: 16, borderRadius: radius.md, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
    buttonText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
    disabled: { opacity: 0.5 },
    link: { textAlign: 'center', color: c.link, marginTop: 4, fontWeight: '600', paddingVertical: 8 },
    row: { flexDirection: 'row', gap: 8 },
    chip: { flex: 1, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center' },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipSmall: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, minHeight: HIT },
    chipText: { color: c.text },
    chipTextActive: { color: c.onPrimary, fontWeight: '700' },
    buttonSecondary: { borderWidth: 1, borderColor: c.borderStrong, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md, alignItems: 'center', backgroundColor: c.surface, minHeight: HIT, justifyContent: 'center' },
    buttonSecondaryText: { color: c.text, fontWeight: '600' },
    buttonDanger: { backgroundColor: c.dangerSolid, paddingVertical: 15, paddingHorizontal: 16, borderRadius: radius.md, alignItems: 'center', minHeight: 50, justifyContent: 'center' },
    buttonDangerText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
    card: {
      borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, padding: 16, gap: 10, backgroundColor: c.surface,
      shadowColor: c.shadow, shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1,
    },
    error: { color: c.danger },
    success: { color: c.ok },
    h2: { fontSize: 18, fontWeight: '700', color: c.text },
    /** Título de seção: pequeno e discreto, separa os blocos sem pesar. */
    section: { fontSize: 13, fontWeight: '700', marginTop: 10, marginLeft: 4, color: c.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 },
    muted: { color: c.textMuted },
    scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  });
}

/** Estilos compartilhados já no tema atual (substitui o antigo objeto estático `ui`). */
export function useUi() {
  const { colors } = useTheme();
  return useMemo(() => makeUi(colors), [colors]);
}
