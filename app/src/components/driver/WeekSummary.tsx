import { View } from 'react-native';
import { formatDay } from '../../lib/dates';
import { useTheme, useUi } from '../../lib/theme';
import type { WeekRow } from '../../lib/useDriverHome';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

export function WeekSummary({ week, today }: { week: WeekRow[]; today: string }) {
  const ui = useUi();
  const { colors } = useTheme();
  if (!week.some((w) => w.trips_done > 0 || w.skipped > 0)) return null;
  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Últimos 7 dias</Text>
      <Card>
        {week.map((w) => (
          <View key={w.day} style={[ui.row, { justifyContent: 'space-between' }]}>
            <Text style={{ fontWeight: w.day === today ? '700' : '400' }}>{formatDay(w.day)}</Text>
            <Text style={ui.muted}>
              {w.trips_done} viagem(ns) · {w.delivered} entregue(s) · {w.skipped} ausência(s)
              {w.not_confirmed > 0 ? <Text style={{ color: colors.danger }}> · ⚠️ {w.not_confirmed} sem confirmação</Text> : null}
            </Text>
          </View>
        ))}
        <Text style={{ fontWeight: '700' }}>
          Total: {week.reduce((a, w) => a + w.delivered, 0)} entregas em {week.reduce((a, w) => a + w.trips_done, 0)} viagens
        </Text>
      </Card>
    </>
  );
}
