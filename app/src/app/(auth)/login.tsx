import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { ui } from '../../lib/ui';

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const err = await signIn(email.trim(), password);
    setBusy(false);
    if (err) Alert.alert('Não foi possível entrar', err);
  }

  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Transporte Escolar</Text>
      <TextInput style={ui.input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={ui.input} placeholder="Senha" secureTextEntry value={password} onChangeText={setPassword} />
      <Pressable style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={submit}>
        <Text style={ui.buttonText}>Entrar</Text>
      </Pressable>
      <Link href="/signup" style={ui.link}>Criar conta</Link>
    </View>
  );
}
