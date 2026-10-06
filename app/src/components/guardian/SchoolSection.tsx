import { useState } from 'react';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import type { School, Student } from '../../lib/types';
import { SchoolPicker, emptySchool, resolveSchoolId, schoolError, type SchoolInput } from '../SchoolPicker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

export function SchoolSection({ student, school, known, isOwner, onSaved }: {
  student: Student; school: School | null; known: School[]; isOwner: boolean; onSaved: () => void;
}) {
  const ui = useUi();
  const { colors } = useTheme();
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

  return (
    <Card>
      <Text style={ui.h2} accessibilityRole="header">Escola</Text>
      {!editing ? (
        <>
          <Text style={{ fontWeight: '600' }}>{school?.name ?? 'Sem escola definida'}</Text>
          {school?.address && <Text style={{ color: colors.textMuted }}>{school.address}</Text>}
          {(start || end) && <Text style={{ color: colors.textMuted }}>Entrada {start || '—'} · Saída {end || '—'}</Text>}
          {isOwner && (
            <Button title={school ? 'Alterar escola' : 'Definir escola'} variant="secondary"
              onPress={() => { setInput({ ...emptySchool, existing: school, start, end }); setError(null); setEditing(true); }} />
          )}
        </>
      ) : (
        <>
          <SchoolPicker value={input} known={known} onChange={setInput} />
          {error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
          <Button title="Salvar escola" loading={busy} onPress={save} />
          <Button title="Cancelar" variant="secondary" onPress={() => setEditing(false)} />
        </>
      )}
    </Card>
  );
}
