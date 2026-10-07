import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { friendlyError } from '../lib/errors';
import { supabase } from '../lib/supabase';
import { useUi } from '../lib/theme';
import { confirmAction, notify } from '../lib/ui';
import { NotificationPrefs } from './NotificationPrefs';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field } from './ui/Field';
import { IconCircle } from './ui/IconCircle';
import { ListRow } from './ui/ListRow';
import { Screen } from './ui/Screen';
import { Section } from './ui/Section';
import { Text } from './ui/Text';
import { useToast } from './ui/Toast';

export function SettingsScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const ui = useUi();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = name.trim() !== (profile?.full_name ?? '') || phone.trim() !== (profile?.phone ?? '');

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={profile?.full_name ?? '?'} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '800' }} numberOfLines={1}>{profile?.full_name}</Text>
          <Text style={ui.muted} numberOfLines={1}>{session?.user.email} · {profile?.role === 'driver' ? 'Motorista' : 'Responsável'}</Text>
        </View>
      </View>

      <Section title="Seus dados" />
      <Card>
        <Field label="Nome completo" placeholder="Seu nome" autoComplete="name" textContentType="name" returnKeyType="next" value={name} onChangeText={setName} error={error} />
        <Field label="Telefone" placeholder="(11) 99999-0000" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
          returnKeyType="done" value={phone} onChangeText={setPhone} onSubmitEditing={save}
          hint={profile?.role === 'driver' ? 'Os responsáveis usam para ligar para você.' : 'O motorista usa para ligar para você.'} />
        <Button title="Salvar" loading={busy} disabled={!dirty} onPress={save} />
      </Card>

      <NotificationPrefs />

      <Section title="Privacidade" />
      <Card>
        <ListRow left={<IconCircle name="shield-checkmark-outline" tone="info" size={36} />} title="Política de Privacidade" onPress={() => router.push('/privacy')} />
        <ListRow divider left={<IconCircle name="document-text-outline" tone="neutral" size={36} />} title="Termos de Uso" onPress={() => router.push('/terms')} />
        <Text style={[ui.muted, { fontSize: 13 }]}>
          A localização da van só existe durante a viagem e é apagada ao finalizá-la. Você pode apagar todos os seus dados a qualquer momento.
        </Text>
      </Card>

      <Button title="Sair" icon="log-out-outline" variant="secondary" onPress={signOut} />
      <Button title="Excluir minha conta" icon="trash-outline" variant="dangerSoft" onPress={deleteAccount} />
    </Screen>
  );
}
