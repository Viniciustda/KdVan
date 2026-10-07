import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useUi } from '../../lib/theme';

/** Cartão padrão; `tone` destaca avisos (borda colorida e fundo suave). */
export function Card({ children, tone, style }: { children: ReactNode; tone?: 'warn' | 'danger' | 'info' | 'ok' | 'quiet'; style?: StyleProp<ViewStyle> }) {
  const ui = useUi();
  const { colors } = useTheme();
  const tint = tone === 'warn' ? [colors.primary, colors.primarySoft]
    : tone === 'danger' ? [colors.danger, colors.dangerSoft]
    : tone === 'info' ? [colors.blue, colors.blueSoft]
    : tone === 'ok' ? [colors.ok, colors.okSoft] : null;
  return (
    <View style={[ui.card, tint && { borderColor: tint[0], backgroundColor: tint[1], shadowOpacity: 0 }, tone === 'quiet' && { backgroundColor: colors.surfaceAlt, shadowOpacity: 0 }, style]}>
      {children}
    </View>
  );
}
