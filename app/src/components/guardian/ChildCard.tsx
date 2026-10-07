import { Pressable, View } from 'react-native';
import { attends, goesAnyDirection, type Override } from '../../lib/attendance';
import { shortAddress } from '../../lib/format';
import { liveStatus, pickTrip, type LiveKind } from '../../lib/liveStatus';
import { useTheme, type Tone } from '../../lib/theme';
import type { Schedule, Student, Trip, TripStop } from '../../lib/types';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import type { IconName } from '../ui/Icon';
import { Icon } from '../ui/Icon';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';

export type ChildRow = {
  student: Student; schedules: Schedule[]; overrides: Override[]; closed: boolean;
  /** Viagens de hoje da van e as paradas deste filho nelas (situação ao vivo no próprio cartão). */
  trips?: Trip[]; stops?: TripStop[];
};

const LIVE: Record<LiveKind, { tone: Tone; icon: IconName }> = {
  coming: { tone: 'info', icon: 'bus' },
  waiting: { tone: 'info', icon: 'bus' },
  onboard: { tone: 'ok', icon: 'bus' },
  arrived: { tone: 'ok', icon: 'checkmark-circle' },
  skipped: { tone: 'neutral', icon: 'remove-circle-outline' },
  absent: { tone: 'neutral', icon: 'remove-circle-outline' },
  unconfirmed: { tone: 'danger', icon: 'warning' },
};

/** Cartão do filho na tela inicial: situação ao vivo, presença de hoje e o "não vai hoje" com um toque. */
export function ChildCard({ row, day, busy, onOpen, onToggle, onReset }: {
  row: ChildRow; day: string; busy: boolean; onOpen: () => void; onToggle: () => void; onReset: () => void;
}) {
  const { colors } = useTheme();
  const { student, schedules, overrides, closed, trips = [], stops = [] } = row;
  const goes = goesAnyDirection(schedules, overrides, day);
  const hasOverride = overrides.length > 0;
  const ida = attends(schedules, overrides, day, 'to_school');
  const volta = attends(schedules, overrides, day, 'to_home');

  // situação ao vivo: só quando o filho está numa viagem de hoje (e não foi pulado)
  const trip = pickTrip(trips);
  const stop = trip ? stops.find((s) => s.trip_id === trip.id) : undefined;
  const live = trip && stop && stop.status !== 'skipped' ? liveStatus(trip, stop) : null;
  // dia encerrado: todas as viagens em que ele iria já terminaram, então não há mais o que avisar
  const dirs = (['to_school', 'to_home'] as const).filter((d) => (d === 'to_school' ? ida : volta));
  const dayDone = dirs.length > 0 && dirs.every((d) => trips.some((t) => t.direction === d && t.status === 'completed'));

  let status: { text: string; tone: Tone; icon: IconName };
  if (closed) status = { text: 'Hoje não há transporte', tone: 'danger', icon: 'close-circle' };
  else if (schedules.length === 0 && !hasOverride) status = { text: 'Hoje: sem rotina', tone: 'neutral', icon: 'calendar-outline' };
  else status = {
    text: `Hoje: ida ${ida ? 'vai' : 'não vai'} · volta ${volta ? 'vai' : 'não vai'}${hasOverride ? ' (alterado por você)' : ''}`,
    tone: goes ? 'ok' : 'danger', icon: goes ? 'checkmark-circle' : 'close-circle',
  };

  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${student.name}`} onPress={onOpen}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
        <Avatar name={student.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }} numberOfLines={1}>{student.name}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 14 }} numberOfLines={1}>{shortAddress(student.home_address)}</Text>
        </View>
        <Icon name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
      {!student.van_id && <Pill tone="warn" icon="link-outline" label="Sem van vinculada — toque para vincular" />}
      {live && <Pill big tone={LIVE[live.kind].tone} icon={LIVE[live.kind].icon} label={live.short} />}
      {!live && <Pill tone={status.tone} icon={status.icon} label={status.text} />}
      {!closed && !dayDone && (
        <View style={{ gap: 4 }}>
          <Button title={goes ? 'Meu filho não vai hoje' : 'Meu filho vai hoje'} variant={goes ? 'dangerSoft' : 'primary'}
            icon={goes ? 'close-circle-outline' : 'checkmark-circle-outline'} loading={busy} onPress={onToggle} />
          {hasOverride && <Button title="Voltar à rotina" variant="ghost" icon="refresh" disabled={busy} onPress={onReset} />}
        </View>
      )}
    </Card>
  );
}
