import { useState } from 'react';
import { friendlyError } from '../../lib/errors';
import type { GeoResult } from '../../lib/geocode';
import { supabase } from '../../lib/supabase';
import type { Student } from '../../lib/types';
import { AddressPicker } from '../AddressPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useTheme } from '../../lib/theme';

export function ChildHeader({ student, isOwner, onSaved }: { student: Student; isOwner: boolean; onSaved: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState<GeoResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    if (!name.trim()) return setError('Informe o nome.');
    setBusy(true); setError(null);
    const patch: Record<string, unknown> = { name: name.trim() };
    if (address) Object.assign(patch, { home_address: address.label, home_lat: address.lat, home_lng: address.lng });
    const { error: err } = await supabase.from('students').update(patch).eq('id', student.id);
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setEditing(false); setAddress(null);
    toast.show('Dados atualizados.');
    onSaved();
  }

  if (!editing) {
    return (
      <>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700' }}>{student.name}</Text>
        <Text style={{ color: colors.textMuted }}>{student.home_address}</Text>
        {isOwner && <Button title="Editar nome e endereço" variant="secondary" onPress={() => { setName(student.name); setAddress(null); setEditing(true); }} />}
      </>
    );
  }
  return (
    <Card>
      <Field label="Nome" placeholder="Nome" value={name} onChangeText={setName} error={error} />
      <Text style={{ color: colors.textMuted }}>Endereço atual: {student.home_address}</Text>
      <AddressPicker label="Novo endereço" placeholder="Deixe em branco para manter" value={address} onChange={setAddress} />
      <Button title="Salvar" loading={busy} onPress={save} />
      <Button title="Cancelar" variant="secondary" onPress={() => setEditing(false)} />
    </Card>
  );
}
