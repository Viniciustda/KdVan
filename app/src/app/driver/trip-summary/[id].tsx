import { useCallback } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { formatDay, formatTime } from '../../../lib/dates';
import { must, mustList } from '../../../lib/errors';
import { supabase } from '../../../lib/supabase';
import { useTheme, useUi } from '../../../lib/theme';
import { formatDuration, minutesBetween, summarizeStops } from '../../../lib/tripStats';
import { directionLabel, type Trip, type TripStop } from '../../../lib/types';
import { useLoader } from '../../../lib/useLoader';
import { Avatar } from '../../../components/ui/Avatar';
import { Card } from '../../../components/ui/Card';
import { ListRow } from '../../../components/ui/ListRow';
import { Pill } from '../../../components/ui/Pill';
import { Screen } from '../../../components/ui/Screen';
import { ScreenState } from '../../../components/ui/ScreenState';
import { Section } from '../../../components/ui/Section';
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
  const stats = [
    { label: 'Entregues', value: String(sum.delivered), color: colors.ok },
    { label: 'Ausências', value: String(sum.skipped), color: colors.textMuted },
    { label: 'Duração', value: formatDuration(total), color: colors.text },
  ];

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '800' }}>{directionLabel[trip.direction]}</Text>
        <Text style={ui.muted}>{formatDay(trip.date)} · {formatTime(trip.started_at)} às {formatTime(trip.ended_at)}</Text>
      </View>
      <View style={ui.row} accessibilityLabel={`${sum.delivered} entregue(s), ${sum.skipped} ausência(s)`}>
        {stats.map((s) => (
          <View key={s.label} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: s.color }}>{s.value}</Text>
            <Text style={[ui.muted, { fontSize: 13 }]}>{s.label}</Text>
          </View>
        ))}
      </View>
      {sum.unconfirmed > 0 && <Pill big tone="danger" icon="warning" label={`${sum.unconfirmed} sem confirmação de entrega`} />}
      <Text style={ui.muted}>Tempo médio a bordo: {formatDuration(sum.avgOnboardMinutes)}</Text>
      <Section title="Alunos" />
      <Card>
        {stops.map((s, i) => (
          <ListRow key={s.id} divider={i > 0} left={<Avatar name={s.students.name} size={38} />} title={s.students.name}
            subtitle={s.status === 'skipped' ? 'Não foi nesta viagem'
              : `Embarque: ${formatTime(s.picked_at)} · Entrega: ${formatTime(s.dropped_at)}`}
            right={s.status === 'skipped' ? <Pill label="Ausente" />
              : s.status === 'dropped_off' ? <Pill tone="ok" label={formatDuration(minutesBetween(s.picked_at, s.dropped_at))} />
              : <Pill tone="danger" icon="warning" label="Sem entrega" />} />
        ))}
      </Card>
    </Screen>
  );
}
