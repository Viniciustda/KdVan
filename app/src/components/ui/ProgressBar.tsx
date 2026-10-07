import { View } from 'react-native';
import { useTheme } from '../../lib/theme';

/** Barra de progresso simples (0 a 1). */
export function ProgressBar({ value, color, label }: { value: number; color?: string; label?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: colors.mutedSoft, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: color ?? colors.ok }} />
    </View>
  );
}
