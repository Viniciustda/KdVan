import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, toneColors, useTheme, type Tone } from '../../lib/theme';
import { Icon, type IconName } from './Icon';

/** Botão redondo só com ícone (ligar, navegar, editar). O rótulo é obrigatório para leitores de tela. */
export function IconButton({ icon, label, onPress, tone = 'neutral', filled, disabled, style }: {
  icon: IconName; label: string; onPress: () => void; tone?: Tone; filled?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { fg, bg } = toneColors(colors, tone);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} hitSlop={6} android_ripple={{ color: 'rgba(0,0,0,0.1)', borderless: true }}
      style={({ pressed }) => [{
        width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: filled ? bg : 'transparent', opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      }, style]}
    >
      <Icon name={icon} size={22} color={tone === 'neutral' ? colors.text : fg} />
    </Pressable>
  );
}
