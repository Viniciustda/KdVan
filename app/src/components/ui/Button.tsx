import { ActivityIndicator, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { HIT, radius, useTheme } from '../../lib/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'danger' | 'dangerSoft' | 'soft' | 'ghost';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: Variant;
  loading?: boolean;
  /** Ícone à esquerda do texto. */
  icon?: IconName;
  /** Botão menor (ações secundárias dentro de cartões). */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Largura por flex (para botões lado a lado). */
  flex?: number;
};

/** Botão com feedback ao toque (opacidade + ripple), estado de carregamento e alvo de toque ≥ 46. */
export function Button({ title, variant = 'primary', loading, disabled, style, flex, icon, small, onPress, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const off = !!disabled || !!loading;
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
    danger: { bg: colors.dangerSolid, fg: '#ffffff', border: colors.dangerSolid },
    dangerSoft: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
    soft: { bg: colors.primarySoft, fg: colors.primaryText, border: colors.primarySoft },
    ghost: { bg: 'transparent', fg: colors.link, border: 'transparent' },
  }[variant];
  const big = !small && variant !== 'ghost' && variant !== 'secondary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: !!loading }}
      accessibilityLabel={rest.accessibilityLabel ?? title}
      disabled={off}
      onPress={onPress}
      android_ripple={{ color: 'rgba(0,0,0,0.12)' }}
      hitSlop={6}
      {...rest}
      style={({ pressed }) => [
        {
          backgroundColor: palette.bg, borderColor: palette.border, borderWidth: variant === 'secondary' ? 1 : 0,
          borderRadius: radius.md, minHeight: big ? 52 : small ? 40 : HIT, paddingVertical: big ? 14 : small ? 8 : 11, paddingHorizontal: small ? 12 : 16,
          alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
          opacity: off ? 0.5 : pressed ? 0.8 : 1, transform: [{ scale: pressed && !off ? 0.985 : 1 }],
        },
        flex != null && { flex },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : icon ? <Icon name={icon} size={small ? 17 : 20} color={palette.fg} /> : null}
      <Text style={{ color: palette.fg, fontWeight: big ? '700' : '600', fontSize: big ? 16 : small ? 14 : 15 }}>{title}</Text>
    </Pressable>
  );
}
