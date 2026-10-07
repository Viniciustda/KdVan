import { View } from 'react-native';
import { formatDay, formatTime } from '../../lib/dates';
import { formatDuration, minutesBetween } from '../../lib/tripStats';
import { useTheme } from '../../lib/theme';
import type { HistoryRow } from '../../lib/useChild';
import { Card } from '../ui/Card';
import { Disclosure } from '../ui/Disclosure';
import { Icon } from '../ui/Icon';
import { Text } from '../ui/Text';

export function HistoryList({ rows }: { rows: HistoryRow[] }) {
  const { colors } = useTheme();
  if (rows.length === 0) return null;
  return (
    <Card>
      <Disclosure title={`Histórico recente (${rows.length})`} icon="time-outline">
        {rows.map((h, i) => {
          const toSchool = h.trips.direction === 'to_school';
          const done = h.status === 'dropped_off';
          return (
            <View key={h.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingTop: i ? 8 : 0 }}>
              <Icon name={done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={done ? colors.ok : colors.textMuted} />
              <Text style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{formatDay(h.trips.date)} · {toSchool ? 'Ida' : 'Volta'}</Text>{'\n'}
                <Text style={{ color: colors.textMuted }}>
                  {done
                    ? `buscado ${formatTime(h.picked_at)} → ${toSchool ? 'escola' : 'casa'} ${formatTime(h.dropped_at)} (${formatDuration(minutesBetween(h.picked_at, h.dropped_at))})`
                    : `a bordo desde ${formatTime(h.picked_at ?? h.completed_at)}`}
                </Text>
              </Text>
            </View>
          );
        })}
      </Disclosure>
    </Card>
  );
}
