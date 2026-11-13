import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';
import { ThemedStack } from '../../components/ThemedStack';
import { useAuth } from '../../lib/auth';

export default function GuardianLayout() {
  const { session } = useAuth();
  // ao sair, a sessão some antes do redirecionamento para o login; as telas daqui dependem dela
  if (!session) return null;
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Meus filhos', headerTitle: '', headerRight: () => <HeaderActions href="/guardian/notifications" settings="/guardian/settings" /> }} />
      <Stack.Screen name="add-child" options={{ title: 'Adicionar filho' }} />
      <Stack.Screen name="child/[id]" options={{ title: 'Acompanhar' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
      <Stack.Screen name="settings" options={{ title: 'Configurações' }} />
    </ThemedStack>
  );
}
