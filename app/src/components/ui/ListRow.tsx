import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Linha de lista: elemento à esquerda (ícone/avatar), título, subtítulo e conteúdo à direita; com toque mostra a seta. */
export function ListRow({ left, title, subtitle, right, onPress, accessibilityLabel, divider }: {
  left?: ReactNode; title: string; subtitle?: string | null; right?: ReactNode; onPress?: () => void;
  accessibilityLabel?: string; divider?: boolean;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontWeight: '600', fontSize: 16 }} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={{ color: colors.textMuted, fontSize: 14 }} numberOfLines={2}>{subtitle}</Text>}
      </View>
      {right}
      {onPress && <Icon name="chevron-forward" size={18} color={colors.textMuted} />}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 52, paddingVertical: 6,
    borderTopWidth: divider ? 1 : 0, borderTopColor: colors.border };
  if (!onPress) return <View style={style} accessibilityLabel={accessibilityLabel}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress}
      style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}>
      {body}
    </Pressable>
  );
}
