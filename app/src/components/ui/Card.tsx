import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useUi } from '../../lib/theme';

/** Cartão padrão; `tone` destaca avisos (borda colorida). */
export function Card({ children, tone, style }: { children: ReactNode; tone?: 'warn' | 'danger' | 'info' | 'quiet'; style?: StyleProp<ViewStyle> }) {
  const ui = useUi();
  const { colors } = useTheme();
  const ring = tone === 'warn' ? colors.primary : tone === 'danger' ? colors.danger : tone === 'info' ? colors.blue : null;
  return <View style={[ui.card, ring && { borderColor: ring, borderWidth: 2 }, tone === 'quiet' && { backgroundColor: colors.surfaceAlt }, style]}>{children}</View>;
}
