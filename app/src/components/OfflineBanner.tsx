import { Text, View } from 'react-native';
import { useOnline } from '../lib/network';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <View style={{ backgroundColor: '#dc2626', paddingVertical: 8, paddingHorizontal: 16 }}>
      <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '600' }}>
        Sem conexão com a internet. Tentando reconectar…
      </Text>
    </View>
  );
}
