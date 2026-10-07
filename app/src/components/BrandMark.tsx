import { View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Icon } from './ui/Icon';
import { Text } from './ui/Text';

/** Marca do app (ícone da van em fundo amarelo) com título e frase de apoio, para as telas de entrada. */
export function BrandMark({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <View style={{
        width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
        shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4,
      }}>
        <Icon name="bus" size={40} color={colors.onPrimary} />
      </View>
      <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center' }}>{title}</Text>
      {subtitle && <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 15, lineHeight: 21 }}>{subtitle}</Text>}
    </View>
  );
}
