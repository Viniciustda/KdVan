import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { shareMessage } from '../../lib/share';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import type { Van } from '../../lib/types';
import { inviteMessage } from '../../lib/vanLink';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
import { IconCircle } from '../ui/IconCircle';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

/** Código em destaque (fácil de ditar por telefone). */
function CodeBox({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, backgroundColor: colors.primarySoft, borderRadius: 14, padding: 10, alignItems: 'center', gap: 2 }}>
      <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text selectable style={{ color: colors.primaryText, fontSize: 20, fontWeight: '800', letterSpacing: 2 }}>{value}</Text>
    </View>
  );
}

/** Convite da van (código e ID para os pais, compartilhar/regenerar) e edição de nome e placa. */
export function VanCard({ van, schools, onChanged, highlight }: { van: Van; schools: string; onChanged: () => void; highlight?: boolean }) {
  const ui = useUi();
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

  async function shareInvite() {
    const r = await shareMessage(inviteMessage(van));
    if (r === 'copied') toast.show('Convite copiado. Cole no WhatsApp ou SMS.');
    else if (r === 'failed') toast.show(`Código ${van.invite_code} · ID ${van.public_id}`, 'info');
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
        <Text style={ui.h2}>Dados da van</Text>
        <Field label="Nome da van" placeholder="Ex.: Van do João" value={name} onChangeText={setName} error={error} returnKeyType="next" />
        <Field label="Placa (opcional)" placeholder="ABC-1D23" autoCapitalize="characters" value={plate} onChangeText={setPlate} returnKeyType="done" onSubmitEditing={save} />
        <View style={ui.row}>
          <Button flex={1} title="Cancelar" variant="secondary" onPress={() => { setEditing(false); setName(van.name); setPlate(van.plate ?? ''); setError(null); }} />
          <Button flex={1} title="Salvar" loading={busy} onPress={save} />
        </View>
      </Card>
    );
  }
  return (
    <Card tone={highlight ? 'warn' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle name="bus" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }} numberOfLines={1}>{van.name}{van.plate ? ` · ${van.plate}` : ''}</Text>
          <Text style={ui.muted} numberOfLines={1}>Escolas: {schools}</Text>
        </View>
        <IconButton icon="create-outline" label="Editar van" onPress={() => setEditing(true)} />
      </View>
      {highlight && <Text style={{ fontWeight: '600' }}>Próximo passo: convide os pais. Eles cadastram o filho e ele aparece aqui.</Text>}
      <View style={ui.row}>
        <CodeBox label="Código de convite" value={van.invite_code} />
        <CodeBox label="Seu ID de motorista" value={van.public_id} />
      </View>
      <Text style={[ui.muted, { fontSize: 13 }]}>Com o código o pai entra direto. Com o seu ID ele envia um pedido e você aceita.</Text>
      <Button title="Convidar pais" icon="share-social-outline" variant={highlight ? 'primary' : 'soft'} onPress={shareInvite} />
      <Button title="Gerar novo código" variant="ghost" small onPress={regenerate} />
    </Card>
  );
}
