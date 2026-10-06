import { useRef, useState } from 'react';
import type { TextInput as RNTextInput } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { DebugLogin } from '../../components/DebugLogin';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { useUi } from '../../lib/theme';

export default function Login() {
  const { signIn } = useAuth();
  const ui = useUi();
  const passwordRef = useRef<RNTextInput>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!email.includes('@') || !password) { setError('Informe seu e-mail e sua senha.'); return; }
    setBusy(true); setError(null);
    const err = await signIn(email.trim(), password);
    setBusy(false);
    if (err) setError(/invalid login/i.test(err) ? 'E-mail ou senha incorretos.' : err);
  }

  return (
    <Screen center>
      <Text style={ui.title} accessibilityRole="header">Transporte Escolar</Text>
      <Field
        label="E-mail" placeholder="voce@email.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        autoComplete="email" textContentType="username" returnKeyType="next" value={email} onChangeText={setEmail}
        onSubmitEditing={() => passwordRef.current?.focus()} blurOnSubmit={false}
      />
      <Field
        ref={passwordRef} label="Senha" placeholder="Sua senha" secureTextEntry autoComplete="current-password"
        textContentType="password" returnKeyType="go" value={password} onChangeText={setPassword} onSubmitEditing={submit}
        error={error}
      />
      <Button title="Entrar" loading={busy} onPress={submit} />
      <Link href="/forgot-password" style={ui.link}>Esqueci minha senha</Link>
      <Link href="/signup" style={ui.link}>Criar conta</Link>
      <DebugLogin />
    </Screen>
  );
}
