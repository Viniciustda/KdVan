import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, useTheme } from '../../lib/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Botão em formato de pílula usado como opção/alternância; expõe o estado "selecionado" a leitores de tela. */
export function Chip({ label, selected, onPress, disabled, tone, flex, style, accessibilityLabel, icon, compact }: {
  label: string; selected?: boolean; onPress?: () => void; disabled?: boolean;
  tone?: 'info' | 'danger'; flex?: number; style?: StyleProp<ViewStyle>; accessibilityLabel?: string; icon?: IconName;
  /** Menos espaço lateral (grades apertadas, como a rotina da semana). */
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const ring = tone === 'info' ? colors.blue : tone === 'danger' ? colors.danger : null;
  const fg = selected ? colors.onPrimary : colors.text;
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
          minHeight: compact ? 40 : HIT, paddingVertical: compact ? 6 : 10, paddingHorizontal: compact ? 6 : 14, borderRadius: 999,
          alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6,
          borderWidth: ring ? 2 : 1, borderColor: ring ?? (selected ? colors.primary : colors.borderStrong),
          backgroundColor: selected ? colors.primary : colors.surface, opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        flex != null && { flex },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={16} color={fg} />}
      <Text style={{ color: fg, fontWeight: selected ? '700' : '500', fontSize: compact ? 14 : 15 }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
