import { useState } from 'react';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

export function VanLinkCard({ studentId, onLinked }: { studentId: string; onLinked: () => void }) {
  const ui = useUi();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function link() {
    if (busy) return;
    if (code.trim().length < 6) return setError('Digite o código completo.');
    setBusy(true); setError(null);
    const { data, error: err } = await supabase.rpc('link_student_to_van', { p_student_id: studentId, p_code: code });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    if (!data) return setError('Código inválido. Confira o código com o motorista.');
    setCode('');
    toast.show('Filho vinculado à van.');
    onLinked();
  }

  return (
    <Card>
      <Text style={ui.h2} accessibilityRole="header">Vincular a uma van</Text>
      <Text style={ui.muted}>Peça o código de convite ao motorista.</Text>
      <Field label="Código da van" placeholder="ex.: 64beea7a" autoCapitalize="none" autoCorrect={false} returnKeyType="go"
        value={code} onChangeText={setCode} onSubmitEditing={link} error={error} />
      <Button title="Vincular" loading={busy} onPress={link} />
    </Card>
  );
}
