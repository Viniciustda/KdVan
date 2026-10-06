import { useState } from 'react';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import type { Van } from '../../lib/types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { Share, Platform } from 'react-native';

/** Dados da van, código de convite (copiar/compartilhar/regenerar) e edição de nome e placa. */
export function VanCard({ van, schools, onChanged }: { van: Van; schools: string; onChanged: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(van.name);
  const [plate, setPlate] = useState(van.plate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    if (!name.trim()) return setError('Informe o nome da van.');
    setBusy(true); setError(null);
    const { error: err } = await supabase.from('vans').update({ name: name.trim(), plate: plate.trim() || null }).eq('id', van.id);
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setEditing(false);
    toast.show('Dados da van atualizados.');
    onChanged();
  }

  async function shareVanCode() {
    const message = `Para acompanhar seu filho na ${van.name} pelo app Transporte Escolar: instale o app, crie sua conta de responsável, cadastre seu filho e use o código da van: ${van.invite_code}`;
    if (Platform.OS === 'web') {
      try { await navigator.clipboard.writeText(message); toast.show('Mensagem copiada. Cole no WhatsApp ou SMS.'); }
      catch { toast.show(`Código da van: ${van.invite_code}`, 'info'); }
      return;
    }
    await Share.share({ message });
  }

  function regenerate() {
    confirmAction('Gerar novo código',
      'O código atual deixa de funcionar para novos vínculos. Quem já está vinculado continua normalmente.', async () => {
        const { data, error: err } = await supabase.rpc('regenerate_van_code', { p_van: van.id });
        if (err) return toast.show(friendlyError(err), 'error');
        toast.show(`Novo código: ${data as string}`);
        onChanged();
      });
  }

  if (editing) {
    return (
      <Card>
        <Field label="Nome da van" placeholder="Ex.: Van do João" value={name} onChangeText={setName} error={error} returnKeyType="next" />
        <Field label="Placa (opcional)" placeholder="ABC-1D23" autoCapitalize="characters" value={plate} onChangeText={setPlate} returnKeyType="done" onSubmitEditing={save} />
        <Button title="Salvar" loading={busy} onPress={save} />
        <Button title="Cancelar" variant="secondary" onPress={() => { setEditing(false); setName(van.name); setPlate(van.plate ?? ''); setError(null); }} />
      </Card>
    );
  }
  return (
    <Card>
      <Text style={{ fontSize: 18, fontWeight: '700' }}>{van.name}{van.plate ? ` · ${van.plate}` : ''}</Text>
      <Text style={{ color: colors.textMuted }}>Escolas: {schools}</Text>
      <Text>Código de convite para os pais: <Text style={{ fontWeight: '800' }} selectable>{van.invite_code}</Text></Text>
      <Button title="Enviar código aos pais" variant="secondary" onPress={shareVanCode} />
      <Button title="Editar van" variant="secondary" onPress={() => setEditing(true)} />
      <Button title="Gerar novo código" variant="ghost" onPress={regenerate} />
    </Card>
  );
}
