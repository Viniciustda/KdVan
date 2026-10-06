import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';

export default function DriverLayout() {
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center', contentStyle: { backgroundColor: '#f4f5f7' }, headerShadowVisible: false, headerStyle: { backgroundColor: '#ffffff' } }}>
      <Stack.Screen name="index" options={{ title: 'Minha van', headerRight: () => <HeaderActions href="/driver/notifications" settings="/driver/settings" /> }} />
      <Stack.Screen name="trip/[id]" options={{ title: 'Viagem' }} />
      <Stack.Screen name="add-student" options={{ title: 'Cadastrar aluno' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
      <Stack.Screen name="settings" options={{ title: 'Configurações' }} />
    </Stack>
  );
}
