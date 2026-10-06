import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Button } from './Button';
import { SkeletonCards } from './Skeleton';
import { Text } from './Text';

/** Estado de tela: carregando (esqueleto), erro com "Tentar de novo" ou vazio com chamada para ação. */
export function ScreenState({ kind, title, message, onRetry, action, count }: {
  kind: 'loading' | 'error' | 'empty';
  title?: string; message?: string; onRetry?: () => void; action?: ReactNode; count?: number;
}) {
  const { colors } = useTheme();
  if (kind === 'loading') return <SkeletonCards count={count ?? 2} />;
  const isError = kind === 'error';
  return (
    <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 16 }}>
      <Text style={{ fontSize: 40 }}>{isError ? '📡' : '🚐'}</Text>
      <Text style={{ fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
        {title ?? (isError ? 'Não foi possível carregar' : 'Nada por aqui ainda')}
      </Text>
      {message && <Text style={{ color: colors.textMuted, textAlign: 'center' }}>{message}</Text>}
      {isError && onRetry && <Button title="Tentar de novo" onPress={onRetry} style={{ alignSelf: 'stretch' }} />}
      {action}
    </View>
  );
}
