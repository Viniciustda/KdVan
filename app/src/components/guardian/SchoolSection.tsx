import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { School, Student } from '../../lib/types';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../SchoolPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { IconCircle } from '../ui/IconCircle';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

export function SchoolSection({ student, school, known, isOwner, onSaved }: {
  student: Student; school: School | null; known: School[]; isOwner: boolean; onSaved: () => void;
}) {
  const ui = useUi();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState<SchoolInput>(emptySchool);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = (student.school_start ?? '').slice(0, 5);
  const end = (student.school_end ?? '').slice(0, 5);

  async function save() {
    if (busy) return;
    const err = schoolError(input);
    if (err) return setError(err);
    setBusy(true); setError(null);
    try {
      const school_id = await resolveSchoolId(input);
      const { error: e } = await supabase.from('students').update({
        school_id, school_start: input.start || null, school_end: input.end || null,
      }).eq('id', student.id);
      if (e) throw e;
      setEditing(false);
      toast.show('Escola atualizada.');
      onSaved();
    } catch (e) { setError(friendlyError(e)); }
    setBusy(false);
  }

  const startEdit = () => { setInput({ ...emptySchool, existing: school, start, end }); setError(null); setEditing(true); };
  const times = start || end ? `Entrada ${start || '—'} · Saída ${end || '—'}` : null;

  return (
    <>
      <Section title="Escola" />
      <Card>
        {!editing ? (
          <ListRow left={<IconCircle name="school" tone="ok" />} title={school?.name ?? 'Sem escola definida'}
            subtitle={[school?.address?.split(',').slice(0, 2).join(','), times].filter(Boolean).join('\n') || null}
            right={isOwner ? <IconButton icon="create-outline" label={school ? 'Alterar escola' : 'Definir escola'} onPress={startEdit} /> : undefined} />
        ) : (
          <>
            <SchoolPicker value={input} known={known} onChange={setInput} />
            {error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
            <View style={ui.row}>
              <Button flex={1} title="Cancelar" variant="secondary" onPress={() => setEditing(false)} />
              <Button flex={1} title="Salvar escola" loading={busy} onPress={save} />
            </View>
          </>
        )}
      </Card>
    </>
  );
}
