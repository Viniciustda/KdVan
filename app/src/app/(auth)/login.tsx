import { useRef, useState } from 'react';
import { View, type TextInput as RNTextInput } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { useTheme, useUi } from '../../lib/theme';
import { BrandMark } from '../../components/BrandMark';
import { DebugLogin } from '../../components/DebugLogin';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';

export default function Login() {
  const { signIn } = useAuth();
  const ui = useUi();
  const { colors } = useTheme();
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
    <Screen center contentStyle={{ maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      <BrandMark title="Transporte Escolar" subtitle="Acompanhe a van em tempo real e avise o motorista com um toque." />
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
      <Button title="Entrar" loading={busy} onPress={submit} style={{ marginTop: 4 }} />
      <Link href="/forgot-password" style={ui.link}>Esqueci minha senha</Link>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
        <Text style={{ color: colors.textMuted }}>Ainda não tem conta?</Text>
        <Link href="/signup" style={[ui.link, { marginTop: 0 }]}>Criar conta</Link>
      </View>
      <DebugLogin />
    </Screen>
  );
}
