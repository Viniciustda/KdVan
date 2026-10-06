import { useRef, useState } from 'react';
import type { TextInput as RNTextInput } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { friendlyError } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { useUi } from '../lib/theme';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Screen } from '../components/ui/Screen';
import { ScreenState } from '../components/ui/ScreenState';
import { Text } from '../components/ui/Text';
import { useToast } from '../components/ui/Toast';

export default function ResetPassword() {
  const { session, loading, profile } = useAuth();
  const ui = useUi();
  const toast = useToast();
  const router = useRouter();
  const confirmRef = useRef<RNTextInput>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.');
    if (password !== confirm) return setError('As senhas não conferem.');
    setBusy(true); setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    toast.show('Senha alterada. Use a nova senha nos próximos acessos.');
    router.replace(profile?.role === 'driver' ? '/driver' : '/guardian');
  }

  if (loading) return <Screen center><ScreenState kind="loading" count={1} /></Screen>;
  if (!session) {
    return (
      <Screen center>
        <Text style={ui.title} accessibilityRole="header">Link inválido ou expirado</Text>
        <Text style={ui.muted}>Peça um novo link de recuperação de senha.</Text>
        <Link href="/forgot-password" style={ui.link}>Recuperar senha</Link>
      </Screen>
    );
  }
  return (
    <Screen center>
      <Text style={ui.title} accessibilityRole="header">Nova senha</Text>
      <Field label="Nova senha" placeholder="Mínimo de 8 caracteres" secureTextEntry autoComplete="new-password" textContentType="newPassword"
        returnKeyType="next" value={password} onChangeText={setPassword} onSubmitEditing={() => confirmRef.current?.focus()} blurOnSubmit={false} />
      <Field ref={confirmRef} label="Repita a nova senha" placeholder="Repita a senha" secureTextEntry autoComplete="new-password"
        textContentType="newPassword" returnKeyType="done" value={confirm} onChangeText={setConfirm} onSubmitEditing={submit} error={error} />
      <Button title="Salvar nova senha" loading={busy} onPress={submit} />
    </Screen>
  );
}
