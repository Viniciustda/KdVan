import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';
import { ThemedStack } from '../../components/ThemedStack';

export default function DriverLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Minha van', headerRight: () => <HeaderActions href="/driver/notifications" settings="/driver/settings" /> }} />
      <Stack.Screen name="trip/[id]" options={{ title: 'Viagem' }} />
      <Stack.Screen name="trip-summary/[id]" options={{ title: 'Resumo da viagem' }} />
      <Stack.Screen name="add-student" options={{ title: 'Cadastrar aluno' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
      <Stack.Screen name="settings" options={{ title: 'Configurações' }} />
    </ThemedStack>
  );
}
