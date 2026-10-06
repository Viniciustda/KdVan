import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, useTheme } from '../../lib/theme';
import { Text } from './Text';

/** Botão em formato de pílula usado como opção/alternância; expõe o estado "selecionado" a leitores de tela. */
export function Chip({ label, selected, onPress, disabled, tone, flex, style, accessibilityLabel }: {
  label: string; selected?: boolean; onPress?: () => void; disabled?: boolean;
  tone?: 'info' | 'danger'; flex?: number; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const ring = tone === 'info' ? colors.blue : tone === 'danger' ? colors.danger : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(0,0,0,0.1)' }}
      style={({ pressed }) => [
        {
          minHeight: HIT, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
          borderWidth: ring ? 2 : 1, borderColor: ring ?? (selected ? colors.primary : colors.borderStrong),
          backgroundColor: selected ? colors.primary : colors.surface, opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        flex != null && { flex },
        style,
      ]}
    >
      <Text style={{ color: selected ? colors.onPrimary : colors.text, fontWeight: selected ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}
