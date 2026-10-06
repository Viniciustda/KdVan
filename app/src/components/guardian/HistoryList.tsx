import { formatDay, formatTime } from '../../lib/dates';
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
              ? `${h.trips.direction === 'to_school' ? 'chegou na escola' : 'chegou em casa'} às ${formatTime(h.completed_at)}`
              : `a bordo desde ${formatTime(h.completed_at)}`}
          </Text>
        ))}
      </Card>
    </>
  );
}
