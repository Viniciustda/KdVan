import { useState } from 'react';
import { useAuth } from '../../lib/auth';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

/** Primeiro acesso do motorista: cadastro da van. */
export function VanSetupForm({ onCreated }: { onCreated: () => void }) {
  const { session } = useAuth();
  const ui = useUi();
  const toast = useToast();
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (busy) return;
    if (!name.trim()) return setError('Informe o nome da van.');
    setBusy(true); setError(null);
    const { error: err } = await supabase.from('vans').insert({ driver_id: session!.user.id, name: name.trim(), plate: plate.trim() || null });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    toast.show('Van criada! Agora cadastre seus alunos ou passe o código aos pais.');
    onCreated();
  }

  return (
    <>
      <Text style={ui.title} accessibilityRole="header">Cadastre sua van</Text>
      <Text style={ui.muted}>É rápido: depois você recebe um código para os pais e já pode montar sua rota.</Text>
      <Field label="Nome da van" placeholder="Ex.: Van do João" returnKeyType="next" value={name} onChangeText={setName} error={error} />
      <Field label="Placa (opcional)" placeholder="ABC-1D23" autoCapitalize="characters" returnKeyType="done" value={plate} onChangeText={setPlate} onSubmitEditing={create} />
      <Button title="Criar van" loading={busy} onPress={create} />
    </>
  );
}
