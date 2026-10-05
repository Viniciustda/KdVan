import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { notify, ui } from '../lib/ui';

export default function ResetPassword() {
  const { session, loading, profile } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (password.length < 8) return notify('A senha precisa ter pelo menos 8 caracteres');
    if (password !== confirm) return notify('As senhas não conferem');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return notify('Não foi possível alterar a senha', error.message);
    notify('Senha alterada', 'Use a nova senha nos próximos acessos.');
    router.replace(profile?.role === 'driver' ? '/driver' : '/guardian');
  }

  if (loading) return <View style={ui.screen}><Text>Carregando…</Text></View>;
  if (!session) {
    return (
      <View style={ui.screen}>
        <Text style={ui.title}>Link inválido ou expirado</Text>
        <Text style={ui.muted}>Peça um novo link de recuperação de senha.</Text>
        <Link href="/forgot-password" style={ui.link}>Recuperar senha</Link>
      </View>
    );
  }
  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Nova senha</Text>
      <TextInput style={ui.input} placeholder="Nova senha (mín. 8 caracteres)" secureTextEntry value={password} onChangeText={setPassword} />
      <TextInput style={ui.input} placeholder="Repita a nova senha" secureTextEntry value={confirm} onChangeText={setConfirm} onSubmitEditing={submit} />
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={submit}>
        <Text style={ui.buttonText}>Salvar nova senha</Text>
      </Pressable>
    </View>
  );
}
