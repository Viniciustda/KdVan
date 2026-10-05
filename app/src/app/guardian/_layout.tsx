import { Pressable, Text } from 'react-native';
import { Stack } from 'expo-router';
import { useAuth } from '../../lib/auth';

export default function GuardianLayout() {
  const { signOut } = useAuth();
  return (
    <Stack screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Meus filhos',
          headerRight: () => (
            <Pressable onPress={signOut}><Text style={{ color: '#1d4ed8' }}>Sair</Text></Pressable>
          ),
        }}
      />
      <Stack.Screen name="add-child" options={{ title: 'Adicionar filho' }} />
      <Stack.Screen name="child/[id]" options={{ title: 'Acompanhar' }} />
    </Stack>
  );
}
