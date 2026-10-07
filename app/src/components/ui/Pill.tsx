import { View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, toneColors, useTheme, type Tone } from '../../lib/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Selo de situação (ex.: "Vai hoje", "Van a caminho"): fundo suave, texto e ícone na cor do tom. */
export function Pill({ label, tone = 'neutral', icon, big, style, accessibilityLabel }: {
  label: string; tone?: Tone; icon?: IconName; big?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const { fg, bg } = toneColors(colors, tone);
  return (
    <View accessibilityLabel={accessibilityLabel} style={[{
      flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: bg,
      borderRadius: radius.pill, paddingVertical: big ? 8 : 5, paddingHorizontal: big ? 12 : 10, maxWidth: '100%',
    }, style]}>
      {icon && <Icon name={icon} size={big ? 18 : 15} color={fg} />}
      <Text style={{ color: fg, fontWeight: '700', fontSize: big ? 15 : 13, flexShrink: 1 }}>{label}</Text>
    </View>
  );
}
