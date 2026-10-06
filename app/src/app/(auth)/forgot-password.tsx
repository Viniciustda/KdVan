import { useState } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field } from '../../components/ui/Field';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';

/** Para onde o link do e-mail leva: a rota de nova senha, na web ou no esquema do app. */
function redirectUrl(): string {
  return Platform.OS === 'web' ? `${window.location.origin}/reset-password` : Linking.createURL('reset-password');
}

export default function ForgotPassword() {
  const ui = useUi();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Informe um e-mail válido.'); return; }
    setBusy(true); setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl() });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSent(true); // mesma resposta exista ou não a conta (não revela quais e-mails estão cadastrados)
  }

  return (
    <Screen center>
      <Text style={ui.title} accessibilityRole="header">Recuperar senha</Text>
      {sent ? (
        <Card tone="info">
          <Text style={{ fontWeight: '700' }}>Confira seu e-mail</Text>
          <Text>Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.</Text>
        </Card>
      ) : (
        <>
          <Text style={ui.muted}>Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</Text>
          <Field label="E-mail" placeholder="voce@email.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
            autoComplete="email" textContentType="emailAddress" returnKeyType="send" value={email} onChangeText={setEmail}
            onSubmitEditing={submit} error={error} />
          <Button title="Enviar link" loading={busy} onPress={submit} />
        </>
      )}
      <Link href="/login" style={ui.link}>Voltar ao login</Link>
    </Screen>
  );
}
