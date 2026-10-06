import { formatDay, formatTime } from '../../lib/dates';
import { formatDuration, minutesBetween } from '../../lib/tripStats';
import { useUi } from '../../lib/theme';
import type { HistoryRow } from '../../lib/useChild';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

export function HistoryList({ rows }: { rows: HistoryRow[] }) {
  const ui = useUi();
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Histórico recente</Text>
      <Card>
        {rows.map((h) => (
          <Text key={h.id}>
            {formatDay(h.trips.date)} · {h.trips.direction === 'to_school' ? 'Ida' : 'Volta'} ·{' '}
            {h.status === 'dropped_off'
              ? `buscado ${formatTime(h.picked_at)} → ${h.trips.direction === 'to_school' ? 'escola' : 'casa'} ${formatTime(h.dropped_at)} (${formatDuration(minutesBetween(h.picked_at, h.dropped_at))})`
              : `a bordo desde ${formatTime(h.picked_at ?? h.completed_at)}`}
          </Text>
        ))}
      </Card>
    </>
  );
}
