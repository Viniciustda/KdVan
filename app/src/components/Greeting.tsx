import { View } from 'react-native';
import { formatLongDay, greeting } from '../lib/dates';
import { firstName } from '../lib/format';
import { useTheme } from '../lib/theme';
import { Text } from './ui/Text';

/** Cabeçalho das telas iniciais: saudação com o primeiro nome e a data de hoje por extenso. */
export function Greeting({ name, day }: { name?: string | null; day: string }) {
  const { colors } = useTheme();
  const first = firstName(name);
  return (
    <View style={{ gap: 2, marginBottom: 4 }}>
      <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>
        {greeting()}{first ? `, ${first}` : ''}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 15 }}>Hoje é {formatLongDay(day)}</Text>
    </View>
  );
}
