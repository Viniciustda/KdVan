import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, ui } from '../../lib/ui';

/** Para onde o link do e-mail leva: a rota de nova senha, na web ou no esquema do app. */
function redirectUrl(): string {
  return Platform.OS === 'web' ? `${window.location.origin}/reset-password` : Linking.createURL('reset-password');
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!email.includes('@')) return notify('Informe seu e-mail');
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl() });
    setBusy(false);
    if (error) return notify('Não foi possível enviar', error.message);
    setSent(true); // mesma resposta exista ou não a conta (não revela quais e-mails estão cadastrados)
  }

  return (
    <View style={ui.screen}>
      <Text style={ui.title}>Recuperar senha</Text>
      {sent ? (
        <Text>Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.</Text>
      ) : (
        <>
          <Text style={ui.muted}>Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</Text>
          <TextInput style={ui.input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} onSubmitEditing={submit} />
          <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={submit}>
            <Text style={ui.buttonText}>Enviar link</Text>
          </Pressable>
        </>
      )}
      <Link href="/login" style={ui.link}>Voltar ao login</Link>
    </View>
  );
}
