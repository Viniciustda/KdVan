import { useState } from 'react';
import { Link } from 'expo-router';
import { useAuth } from '../lib/auth';
import { friendlyError } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { useUi } from '../lib/theme';
import { confirmAction, notify } from '../lib/ui';
import { NotificationPrefs } from './NotificationPrefs';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Screen } from './ui/Screen';
import { Text } from './ui/Text';
import { useToast } from './ui/Toast';

export function SettingsScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const ui = useUi();
  const toast = useToast();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    if (!name.trim()) return setError('Informe seu nome.');
    setBusy(true); setError(null);
    const { error: err } = await supabase.from('profiles')
      .update({ full_name: name.trim(), phone: phone.trim() || null }).eq('id', session!.user.id);
    setBusy(false);
    if (err) return toast.show(friendlyError(err), 'error');
    await refreshProfile();
    toast.show('Dados atualizados');
  }

  function deleteAccount() {
    confirmAction(
      'Excluir minha conta',
      profile?.role === 'driver'
        ? 'Sua van, viagens e avisos serão apagados, e os alunos serão desvinculados. Não pode ser desfeito.'
        : 'Seus filhos, rotinas, viagens e avisos serão apagados. Não pode ser desfeito.',
      async () => {
        const { error: err } = await supabase.rpc('delete_my_account');
        if (err) return notify('Não foi possível excluir', friendlyError(err));
        await signOut();
      },
    );
  }

  return (
    <Screen>
      <Text style={ui.muted}>{session?.user.email}</Text>
      <Field label="Nome completo" placeholder="Seu nome" autoComplete="name" textContentType="name" returnKeyType="next" value={name} onChangeText={setName} error={error} />
      <Field label="Telefone" placeholder="(11) 99999-0000" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
        returnKeyType="done" value={phone} onChangeText={setPhone} onSubmitEditing={save} />
      <Button title="Salvar" loading={busy} onPress={save} />
      <Button title="Sair" variant="secondary" onPress={signOut} />
      <NotificationPrefs />
      <Text style={ui.h2} accessibilityRole="header">Privacidade</Text>
      <Link href="/privacy" style={ui.link}>Política de Privacidade</Link>
      <Link href="/terms" style={ui.link}>Termos de Uso</Link>
      <Text style={ui.muted}>
        A localização da van só existe durante a viagem e é apagada ao finalizá-la. Você pode apagar todos os seus dados a qualquer momento.
      </Text>
      <Button title="Excluir minha conta" variant="danger" onPress={deleteAccount} />
    </Screen>
  );
}
