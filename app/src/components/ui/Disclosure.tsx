import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Linha que abre/fecha um conteúdo secundário (mantém a tela limpa: o que é raro fica recolhido). */
export function Disclosure({ title, icon, children, initiallyOpen = false, subtitle }: {
  title: string; icon?: IconName; children: ReactNode; initiallyOpen?: boolean; subtitle?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title}
        onPress={() => setOpen((v) => !v)} hitSlop={4}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        {icon && <Icon name={icon} size={20} color={colors.link} />}
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.link, fontWeight: '600', fontSize: 15 }}>{title}</Text>
          {!!subtitle && <Text style={{ color: colors.textMuted, fontSize: 13 }}>{subtitle}</Text>}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {open && children}
    </View>
  );
}
