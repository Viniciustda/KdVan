import { useEffect, useState } from 'react';
import { Animated, View, type DimensionValue } from 'react-native';
import { useTheme, useUi } from '../../lib/theme';

/** Barra pulsante usada enquanto os dados carregam. */
export function Skeleton({ width = '100%', height = 14 }: { width?: DimensionValue; height?: number }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ width, height, borderRadius: 6, backgroundColor: colors.borderStrong, opacity }} />;
}

/** Cartões-esqueleto para listas em carregamento. */
export function SkeletonCards({ count = 2 }: { count?: number }) {
  const ui = useUi();
  return (
    <View style={{ gap: 12 }} accessibilityLabel="Carregando" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[ui.card, { gap: 12 }]}>
          <Skeleton width="55%" height={18} />
          <Skeleton width="85%" />
          <Skeleton width="100%" height={44} />
        </View>
      ))}
    </View>
  );
}
