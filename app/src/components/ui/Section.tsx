import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useUi } from '../../lib/theme';
import { Text } from './Text';

/** Título discreto de seção, com ação opcional à direita (ex.: "Ver tudo"). */
export function Section({ title, right }: { title: string; right?: ReactNode }) {
  const ui = useUi();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <Text style={ui.section} accessibilityRole="header">{title}</Text>
      {right}
    </View>
  );
}
