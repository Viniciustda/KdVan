import { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { formatDay, formatTime } from '../../../lib/dates';
import { must, mustList } from '../../../lib/errors';
import { supabase } from '../../../lib/supabase';
import { useTheme, useUi } from '../../../lib/theme';
import { formatDuration, minutesBetween, summarizeStops } from '../../../lib/tripStats';
import { directionLabel, type Trip, type TripStop } from '../../../lib/types';
import { useLoader } from '../../../lib/useLoader';
import { Card } from '../../../components/ui/Card';
import { Screen } from '../../../components/ui/Screen';
import { ScreenState } from '../../../components/ui/ScreenState';
import { Text } from '../../../components/ui/Text';

type Row = TripStop & { students: { name: string } };

/** Detalhe de uma viagem concluída: horários reais de cada aluno e totais. */
export default function TripSummary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ui = useUi();
  const { colors } = useTheme();
  const fetchIt = useCallback(async () => {
    const trip = must(await supabase.from('trips').select('*').eq('id', id).single()) as Trip & { started_at: string | null; ended_at: string | null };
    const stops = mustList<unknown>(await supabase.from('trip_stops').select('*, students(name)').eq('trip_id', id).order('position')) as Row[];
    return { trip, stops };
  }, [id]);
  const { data, loading, error, reload, refresh, refreshing } = useLoader(fetchIt, { deps: [id] });

  if (loading) return <Screen><ScreenState kind="loading" count={2} /></Screen>;
  if (error || !data) return <Screen><ScreenState kind="error" message={error ?? undefined} onRetry={reload} /></Screen>;
  const { trip, stops } = data;
  const sum = summarizeStops(stops);
  const total = minutesBetween(trip.started_at, trip.ended_at);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>{directionLabel[trip.direction]}</Text>
      <Text style={ui.muted}>{formatDay(trip.date)} · {formatTime(trip.started_at)} às {formatTime(trip.ended_at)} · {formatDuration(total)}</Text>
      <Card>
        <Text>✅ {sum.delivered} entregue(s) · ✖ {sum.skipped} ausência(s)</Text>
        {sum.unconfirmed > 0 && <Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {sum.unconfirmed} sem confirmação</Text>}
        <Text style={ui.muted}>Tempo médio a bordo: {formatDuration(sum.avgOnboardMinutes)}</Text>
      </Card>
      <Text style={ui.h2} accessibilityRole="header">Alunos</Text>
      {stops.map((s) => (
        <Card key={s.id}>
          <Text style={{ fontWeight: '700' }}>{s.students.name}</Text>
          {s.status === 'skipped' ? <Text style={ui.muted}>✖ Não foi nesta viagem</Text> : (
            <>
              <Text>Embarque: {formatTime(s.picked_at)} · Entrega: {formatTime(s.dropped_at)}</Text>
              <Text style={ui.muted}>
                {s.status === 'dropped_off' ? `A bordo por ${formatDuration(minutesBetween(s.picked_at, s.dropped_at))}` : '⚠️ Entrega não confirmada'}
              </Text>
            </>
          )}
        </Card>
      ))}
    </Screen>
  );
}
