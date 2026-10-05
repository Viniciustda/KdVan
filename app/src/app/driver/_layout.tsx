import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';

export default function DriverLayout() {
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen name="index" options={{ title: 'Minha van', headerRight: () => <HeaderActions href="/driver/notifications" /> }} />
      <Stack.Screen name="trip/[id]" options={{ title: 'Viagem' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
    </Stack>
  );
}
