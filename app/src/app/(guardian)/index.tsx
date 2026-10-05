import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../lib/auth';
import { ui } from '../../lib/ui';

export default function Home() {
  const { profile, signOut } = useAuth();
  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Meus filhos</Text>
      <Text>Olá, {profile?.full_name}</Text>
      <Pressable style={ui.button} onPress={signOut}>
        <Text style={ui.buttonText}>Sair</Text>
      </Pressable>
    </View>
  );
}
