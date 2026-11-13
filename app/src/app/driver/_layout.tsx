import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';
import { ThemedStack } from '../../components/ThemedStack';
import { useAuth } from '../../lib/auth';

export default function DriverLayout() {
  const { session } = useAuth();
  // ao sair, a sessão some antes do redirecionamento para o login; as telas daqui dependem dela
  if (!session) return null;
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Minha van', headerTitle: '', headerRight: () => <HeaderActions href="/driver/notifications" settings="/driver/settings" /> }} />
      <Stack.Screen name="trip/[id]" options={{ title: 'Viagem' }} />
      <Stack.Screen name="trip-summary/[id]" options={{ title: 'Resumo da viagem' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
      <Stack.Screen name="settings" options={{ title: 'Configurações' }} />
    </ThemedStack>
  );
}
