import { View } from 'react-native';
import { toneColors, useTheme, type Tone } from '../../lib/theme';
import { Icon, type IconName } from './Icon';

/** Ícone num círculo de fundo suave (cabeçalhos de cartão, estados vazios, itens de lista). */
export function IconCircle({ name, tone = 'warn', size = 40 }: { name: IconName; tone?: Tone; size?: number }) {
  const { colors } = useTheme();
  const { fg, bg } = toneColors(colors, tone);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.5} color={fg} />
    </View>
  );
}
