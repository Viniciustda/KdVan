import { useState } from 'react';
import { View } from 'react-native';
import { formatDay } from '../../lib/dates';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

/** Seletor dos próximos 7 dias (🚫 marca dias sem transporte). */
export function DayPicker({ days, day, closures, onChange }: { days: string[]; day: string; closures: Record<string, string | null>; onChange: (d: string) => void }) {
  const ui = useUi();
  return (
    <View style={[ui.row, { flexWrap: 'wrap' }]}>
      {days.map((d, i) => (
        <Chip key={d} selected={d === day} onPress={() => onChange(d)}
          label={`${d in closures ? '🚫 ' : ''}${i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : formatDay(d)}`}
          accessibilityLabel={`${i === 0 ? 'Hoje' : formatDay(d)}${d in closures ? ', sem transporte' : ''}`} />
      ))}
    </View>
  );
}

/** Cancelar (ou reabrir) o dia inteiro: avisa todos os responsáveis da van. */
export function ClosureControl({ vanId, day, isToday, closed, reason, onChanged }: {
  vanId: string; day: string; isToday: boolean; closed: boolean; reason: string | null; onChanged: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const [text, setText] = useState('');

  function close() {
    confirmAction('Dia sem transporte', `Todos os responsáveis serão avisados de que não haverá transporte em ${formatDay(day)}.`, async () => {
      const { data, error } = await supabase.rpc('set_van_closure', { p_van: vanId, p_date: day, p_closed: true, p_reason: text });
      if (error) return toast.show(friendlyError(error), 'error');
      setText('');
      toast.show(`Dia cancelado. ${data} responsável(is) avisado(s).`, 'info');
      onChanged();
    });
  }

  async function reopen() {
    const { error } = await supabase.rpc('set_van_closure', { p_van: vanId, p_date: day, p_closed: false });
    if (error) return toast.show(friendlyError(error), 'error');
    toast.show('Dia reaberto.');
    onChanged();
  }

  if (closed) {
    return (
      <Card tone="danger">
        <Text style={{ color: colors.danger, fontWeight: '700' }}>🚫 Sem transporte em {formatDay(day)}{reason ? `: ${reason}` : ''}</Text>
        <Button title="Reabrir este dia" variant="secondary" onPress={reopen} />
      </Card>
    );
  }
  return (
    <Card>
      <Field placeholder="Motivo (opcional): feriado, van na oficina…" value={text} onChangeText={setText} returnKeyType="done" />
      <Button title={`Marcar ${isToday ? 'hoje' : formatDay(day)} como sem transporte`} variant="secondary" onPress={close} />
    </Card>
  );
}
