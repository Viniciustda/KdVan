import { Text as RNText, type TextProps } from 'react-native';
import { useTheme } from '../../lib/theme';

/** Text com a cor do tema por padrão (o Text nativo fica preto no modo escuro). */
export function Text({ style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return <RNText {...rest} style={[{ color: colors.text }, style]} />;
}
