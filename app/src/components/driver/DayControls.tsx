import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { formatDay, parseDate, weekdayShort } from '../../lib/dates';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { confirmAction } from '../../lib/ui';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Disclosure } from '../ui/Disclosure';
import { Field } from '../ui/Field';
import { Pill } from '../ui/Pill';
import { useToast } from '../ui/Toast';

/** Seletor dos próximos 7 dias numa faixa rolável (🚫 marca dias sem transporte). */
export function DayPicker({ days, day, closures, onChange }: { days: string[]; day: string; closures: Record<string, string | null>; onChange: (d: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ marginHorizontal: -16, paddingLeft: 16, flexGrow: 0 }}>
      {days.map((d, i) => {
        const closed = d in closures;
        const label = i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : `${weekdayShort[parseDate(d).getDay()]} ${parseDate(d).getDate()}`;
        return (
          <Chip key={d} selected={d === day} onPress={() => onChange(d)} label={`${closed ? '🚫 ' : ''}${label}`}
            accessibilityLabel={`${i === 0 ? 'Hoje' : formatDay(d)}${closed ? ', sem transporte' : ''}`} />
        );
      })}
    </ScrollView>
  );
}

/** Cancelar (ou reabrir) o dia inteiro: avisa todos os responsáveis da van. Fica recolhido até ser preciso. */
export function ClosureControl({ vanId, day, isToday, closed, reason, onChanged }: {
  vanId: string; day: string; isToday: boolean; closed: boolean; reason: string | null; onChanged: () => void;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const when = isToday ? 'hoje' : formatDay(day);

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
        <Pill big tone="danger" icon="close-circle" label={`Sem transporte ${when}${reason ? `: ${reason}` : ''}`} />
        <Button title="Reabrir este dia" variant="secondary" onPress={reopen} />
      </Card>
    );
  }
  return (
    <Disclosure title={`Não vai ter transporte ${when}?`} icon="calendar-clear-outline" subtitle="Feriado, van na oficina… avisa todos os pais de uma vez.">
      <View style={{ gap: 8 }}>
        <Field placeholder="Motivo (opcional): feriado, van na oficina…" value={text} onChangeText={setText} returnKeyType="done" />
        <Button title={`Marcar ${when} como sem transporte`} variant="dangerSoft" onPress={close} />
      </View>
    </Disclosure>
  );
}
