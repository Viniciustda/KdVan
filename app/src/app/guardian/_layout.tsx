import { Stack } from 'expo-router';
import { HeaderActions } from '../../components/HeaderActions';

export default function GuardianLayout() {
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center', contentStyle: { backgroundColor: '#f4f5f7' }, headerShadowVisible: false, headerStyle: { backgroundColor: '#ffffff' } }}>
      <Stack.Screen name="index" options={{ title: 'Meus filhos', headerRight: () => <HeaderActions href="/guardian/notifications" settings="/guardian/settings" /> }} />
      <Stack.Screen name="add-child" options={{ title: 'Adicionar filho' }} />
      <Stack.Screen name="child/[id]" options={{ title: 'Acompanhar' }} />
      <Stack.Screen name="notifications" options={{ title: 'Avisos' }} />
      <Stack.Screen name="settings" options={{ title: 'Configurações' }} />
    </Stack>
  );
}
