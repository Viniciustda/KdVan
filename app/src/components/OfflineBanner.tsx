import { View } from 'react-native';
import { useOnline } from '../lib/network';
import { Text } from './ui/Text';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ backgroundColor: '#b91c1c', paddingVertical: 8, paddingHorizontal: 16 }}>
      <Text style={{ color: '#ffffff', textAlign: 'center', fontWeight: '600' }}>
        Sem conexão com a internet. Tentando reconectar…
      </Text>
    </View>
  );
}
