import { View } from 'react-native';
import { formatDay } from '../../lib/dates';
import { useTheme, useUi } from '../../lib/theme';
import type { WeekRow } from '../../lib/useDriverHome';
import { Disclosure } from '../ui/Disclosure';
import { Text } from '../ui/Text';

/** Números da semana: três totais em destaque e o detalhe por dia recolhido. */
export function WeekSummary({ week, today }: { week: WeekRow[]; today: string }) {
  const ui = useUi();
  const { colors } = useTheme();
  if (!week.some((w) => w.trips_done > 0 || w.skipped > 0)) return null;
  const sum = (k: keyof Omit<WeekRow, 'day'>) => week.reduce((a, w) => a + w[k], 0);
  const stats = [
    { label: 'Viagens', value: sum('trips_done'), color: colors.text },
    { label: 'Entregas', value: sum('delivered'), color: colors.ok },
    { label: 'Ausências', value: sum('skipped'), color: colors.textMuted },
  ];
  const pending = sum('not_confirmed');
  return (
    <View style={{ gap: 10 }}>
      <View style={ui.row}>
        {stats.map((s) => (
          <View key={s.label} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 24, fontWeight: '800', color: s.color }}>{s.value}</Text>
            <Text style={[ui.muted, { fontSize: 13 }]}>{s.label}</Text>
          </View>
        ))}
      </View>
      {pending > 0 && <Text style={{ color: colors.danger, fontWeight: '600' }}>⚠️ {pending} entrega(s) sem confirmação nos últimos 7 dias</Text>}
      <Disclosure title="Ver por dia" icon="stats-chart-outline">
        {week.map((w) => (
          <View key={w.day} style={[ui.row, { justifyContent: 'space-between' }]}>
            <Text style={{ fontWeight: w.day === today ? '700' : '400' }}>{formatDay(w.day)}</Text>
            <Text style={ui.muted}>
              {w.trips_done} viagem(ns) · {w.delivered} entregue(s) · {w.skipped} ausência(s)
              {w.not_confirmed > 0 ? <Text style={{ color: colors.danger }}> · ⚠️ {w.not_confirmed}</Text> : null}
            </Text>
          </View>
        ))}
      </Disclosure>
    </View>
  );
}
