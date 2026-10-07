import type { ComponentProps } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Ícone (Ionicons) já na cor do tema; decorativo para leitores de tela, que leem o rótulo do botão/texto ao lado. */
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  return <Ionicons name={name} size={size} color={color ?? colors.text} accessibilityElementsHidden importantForAccessibility="no" aria-hidden />;
}
