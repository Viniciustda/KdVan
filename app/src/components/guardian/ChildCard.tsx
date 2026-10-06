import { Pressable, View } from 'react-native';
import { attends, goesAnyDirection, type Override } from '../../lib/attendance';
import { useTheme } from '../../lib/theme';
import type { Schedule, Student } from '../../lib/types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

export type ChildRow = { student: Student; schedules: Schedule[]; overrides: Override[]; closed: boolean };

/** Cartão do filho na tela inicial: situação de hoje e o botão de "não vai hoje" com um toque. */
export function ChildCard({ row, day, busy, onOpen, onToggle, onReset }: {
  row: ChildRow; day: string; busy: boolean; onOpen: () => void; onToggle: () => void; onReset: () => void;
}) {
  const { colors } = useTheme();
  const { student, schedules, overrides, closed } = row;
  const goes = goesAnyDirection(schedules, overrides, day);
  const hasOverride = overrides.length > 0;
  const ida = attends(schedules, overrides, day, 'to_school');
  const volta = attends(schedules, overrides, day, 'to_home');

  let status: { text: string; color: string };
  if (closed) status = { text: '🚫 Hoje não há transporte', color: colors.danger };
  else if (schedules.length === 0 && !hasOverride) status = { text: 'Hoje: sem rotina', color: colors.textMuted };
  else status = {
    text: `Hoje: ida ${ida ? 'vai' : 'não vai'} · volta ${volta ? 'vai' : 'não vai'}${hasOverride ? ' (alterado por você)' : ''}`,
    color: goes ? colors.ok : colors.danger,
  };

  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${student.name}`} onPress={onOpen}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, gap: 2 })}>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>{student.name}</Text>
        <Text style={{ color: colors.textMuted }}>{student.home_address}</Text>
        {!student.van_id && <Text style={{ color: colors.danger }}>Sem van vinculada — toque para vincular</Text>}
      </Pressable>
      <Text style={{ color: status.color, fontWeight: '600' }}>{status.text}</Text>
      {!closed && (
        <View style={{ gap: 8 }}>
          <Button title={goes ? 'Meu filho não vai hoje' : 'Meu filho vai hoje'} variant={goes ? 'danger' : 'primary'} loading={busy} onPress={onToggle} />
          {hasOverride && <Button title="Voltar à rotina" variant="secondary" disabled={busy} onPress={onReset} />}
        </View>
      )}
    </Card>
  );
}
