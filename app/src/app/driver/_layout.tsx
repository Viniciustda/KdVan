import { Pressable, Text } from 'react-native';
import { Stack } from 'expo-router';
import { useAuth } from '../../lib/auth';

export default function DriverLayout() {
  const { signOut } = useAuth();
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Minha van',
          headerRight: () => (
            <Pressable onPress={signOut}><Text style={{ color: '#1d4ed8' }}>Sair</Text></Pressable>
          ),
        }}
      />
      <Stack.Screen name="trip/[id]" options={{ title: 'Viagem' }} />
    </Stack>
  );
}
