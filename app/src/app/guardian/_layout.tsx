import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';

export default function GuardianLayout() {
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen name="index" options={{ title: 'Meus filhos', headerRight: () => <HeaderActions href="/guardian/notifications" /> }} />
      <Stack.Screen name="add-child" options={{ title: 'Adicionar filho' }} />
      <Stack.Screen name="child/[id]" options={{ title: 'Acompanhar' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
    </Stack>
  );
}
