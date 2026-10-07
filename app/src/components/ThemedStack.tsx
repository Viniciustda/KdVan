import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '../lib/theme';

/** Opções de cabeçalho/fundo do tema, para qualquer Stack do app. */
export function useStackOptions() {
  const { colors } = useTheme();
  return {
    headerTitleAlign: 'center' as const,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.text,
    headerTitleStyle: { color: colors.text, fontWeight: '700' as const, fontSize: 17 },
    contentStyle: { backgroundColor: colors.bg },
  };
}

export function ThemedStack({ children }: { children: ReactNode }) {
  return <Stack screenOptions={useStackOptions()}>{children}</Stack>;
}
