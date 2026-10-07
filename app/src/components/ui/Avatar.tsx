import { View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './Text';

const HUES = ['#f5a623', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316'];

/** Iniciais do nome num círculo colorido (a cor é sempre a mesma para o mesmo nome). */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const { isDark } = useTheme();
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = HUES[h % HUES.length];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{
      width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
      backgroundColor: hue + (isDark ? '33' : '22'),
    }}>
      <Text style={{ color: hue, fontWeight: '800', fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}
