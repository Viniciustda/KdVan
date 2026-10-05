import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { confirmAction, notify, ui } from '../lib/ui';

export function SettingsScreen() {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) return notify('Informe seu nome');
    setBusy(true);
    const { error } = await supabase.from('profiles')
      .update({ full_name: name.trim(), phone: phone.trim() || null }).eq('id', session!.user.id);
    setBusy(false);
    if (error) return notify('Erro ao salvar', error.message);
    await refreshProfile();
    notify('Dados atualizados');
  }

  function deleteAccount() {
    confirmAction(
      'Excluir minha conta',
      profile?.role === 'driver'
        ? 'Sua van, viagens e avisos serão apagados, e os alunos serão desvinculados. Não pode ser desfeito.'
        : 'Seus filhos, rotinas, viagens e avisos serão apagados. Não pode ser desfeito.',
      async () => {
        const { error } = await supabase.rpc('delete_my_account');
        if (error) return notify('Não foi possível excluir', error.message);
        await signOut();
      },
    );
  }

  return (
    <ScrollView contentContainerStyle={ui.scroll} keyboardShouldPersistTaps="handled">
      <Text style={ui.muted}>{session?.user.email}</Text>
      <TextInput style={ui.input} placeholder="Nome completo" value={name} onChangeText={setName} />
      <TextInput style={ui.input} placeholder="Telefone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} onSubmitEditing={save} />
      <Pressable accessibilityRole="button" style={[ui.button, busy && ui.disabled]} disabled={busy} onPress={save}>
        <Text style={ui.buttonText}>Salvar</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={ui.buttonSecondary} onPress={signOut}><Text style={ui.buttonSecondaryText}>Sair</Text></Pressable>
      <Text style={ui.h2}>Privacidade</Text>
      <Link href="/privacy" style={ui.link}>Política de Privacidade</Link>
      <Link href="/terms" style={ui.link}>Termos de Uso</Link>
      <Text style={ui.muted}>
        A localização da van só existe durante a viagem e é apagada ao finalizá-la. Você pode apagar todos os seus dados a qualquer momento.
      </Text>
      <Pressable accessibilityRole="button" style={ui.buttonDanger} onPress={deleteAccount}><Text style={ui.buttonDangerText}>Excluir minha conta</Text></Pressable>
    </ScrollView>
  );
}
