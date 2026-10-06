import { directionLabel, type Direction, type Trip } from '../../lib/types';
import { useTheme, useUi } from '../../lib/theme';
import type { RosterRow } from '../../lib/useDriverHome';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Ida ou volta do dia: quem vai e o botão de iniciar/continuar a viagem. */
export function DirectionCard({ dir, roster, trip, isToday, closed, onStart, busy }: {
  dir: Direction; roster: RosterRow[]; trip?: Trip; isToday: boolean; closed: boolean; onStart: () => void; busy: boolean;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const going = roster.filter((r) => (dir === 'to_school' ? r.to_school : r.to_home));
  return (
    <Card>
      <Text style={ui.h2} accessibilityRole="header">{directionLabel[dir]}</Text>
      <Text style={ui.muted}>{going.length} aluno(s) {isToday ? 'hoje' : 'neste dia'}</Text>
      {going.map((r) => (
        <Text key={r.student_id}>• {r.name} <Text style={ui.muted}>— {r.home_address.split(',').slice(0, 2).join(',')}</Text></Text>
      ))}
      {!isToday || closed ? null : trip?.status === 'completed' ? (
        <Text style={{ color: colors.ok, fontWeight: '600' }}>Viagem concluída ✓</Text>
      ) : (
        <Button title={trip ? 'Continuar viagem' : 'Iniciar viagem'} loading={busy} disabled={going.length === 0 && !trip} onPress={onStart} />
      )}
    </Card>
  );
}
