import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import type { GeoResult } from '../../lib/geocode';
import { shortAddress } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { Student } from '../../lib/types';
import { AddressPicker } from '../AddressPicker';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={student.name} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '800', letterSpacing: -0.3 }}>{student.name}</Text>
          <Text style={{ color: colors.textMuted }} numberOfLines={2}>{shortAddress(student.home_address)}</Text>
        </View>
        {isOwner && <IconButton icon="create-outline" label="Editar nome e endereço" filled
          onPress={() => { setName(student.name); setAddress(null); setError(null); setEditing(true); }} />}
      </View>
    );
  }
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>Editar dados</Text>
      <Field label="Nome" placeholder="Nome" value={name} onChangeText={setName} error={error} />
      <Text style={{ color: colors.textMuted }}>Endereço atual: {student.home_address}</Text>
      <AddressPicker label="Novo endereço" placeholder="Deixe em branco para manter" value={address} onChange={setAddress} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button flex={1} title="Cancelar" variant="secondary" onPress={() => setEditing(false)} />
        <Button flex={1} title="Salvar" loading={busy} onPress={save} />
      </View>
    </Card>
  );
}
