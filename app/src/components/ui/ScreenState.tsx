import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Button } from './Button';
import { IconCircle } from './IconCircle';
import type { IconName } from './Icon';
import { SkeletonCards } from './Skeleton';
import { Text } from './Text';

/** Estado de tela: carregando (esqueleto), erro com "Tentar de novo" ou vazio com chamada para ação. */
export function ScreenState({ kind, title, message, onRetry, action, count, icon }: {
  kind: 'loading' | 'error' | 'empty';
  title?: string; message?: string; onRetry?: () => void; action?: ReactNode; count?: number; icon?: IconName;
}) {
  const { colors } = useTheme();
  if (kind === 'loading') return <SkeletonCards count={count ?? 2} />;
  const isError = kind === 'error';
  return (
    <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 16 }}>
      <IconCircle name={icon ?? (isError ? 'cloud-offline-outline' : 'bus-outline')} tone={isError ? 'danger' : 'warn'} size={64} />
      <Text style={{ fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
        {title ?? (isError ? 'Não foi possível carregar' : 'Nada por aqui ainda')}
      </Text>
      {message && <Text style={{ color: colors.textMuted, textAlign: 'center', lineHeight: 21 }}>{message}</Text>}
      {isError && onRetry && <Button title="Tentar de novo" icon="refresh" onPress={onRetry} style={{ alignSelf: 'stretch' }} />}
      {action}
    </View>
  );
}
