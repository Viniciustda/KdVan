import { View } from 'react-native';
import { formatTime } from '../../lib/dates';
import { useTheme, useUi } from '../../lib/theme';
import type { Group } from '../../lib/tripPlan';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

type Mark = (status: 'picked_up' | 'dropped_off' | 'skipped', stops: Group['stops']) => void;

/** Um local da rota (casa ou escola) com os alunos a buscar ou a entregar nele. */
export function StopGroupCard({ mode, index, group, onMark, onNavigate, showNavigate }: {
  mode: 'pickup' | 'drop'; index: number; group: Group; onMark: Mark; onNavigate: () => void; showNavigate: boolean;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const { place, stops } = group;
  const aboard = stops.filter((s) => s.status === 'picked_up');
  const icon = place.kind === 'school' ? '🏫' : '🏠';

  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 16 }} accessibilityRole="header">{index + 1}. {icon} {place.label}</Text>
      {showNavigate && <Button title="🧭 Navegar até aqui" variant="secondary" onPress={onNavigate} />}

      {mode === 'pickup' && stops.map((s) => (
        <View key={s.id} style={{ gap: 8 }}>
          <Text>{s.students.name} <Text style={{ color: colors.textMuted }}>· previsto {formatTime(s.eta)}</Text></Text>
          {place.kind === 'home' && <Text style={ui.muted}>{s.alt_lat != null ? `📍 ${s.alt_label}` : s.students.home_address}</Text>}
          <View style={ui.row}>
            <Button flex={2} title="Embarcou" onPress={() => onMark('picked_up', [s])} accessibilityLabel={`${s.students.name} embarcou`} />
            <Button flex={1} title="Pular" variant="secondary" onPress={() => onMark('skipped', [s])} accessibilityLabel={`Pular ${s.students.name}`} />
          </View>
        </View>
      ))}
      {mode === 'pickup' && stops.length > 1 && <Button title="Todos embarcaram" variant="secondary" onPress={() => onMark('picked_up', stops)} />}

      {mode === 'drop' && stops.map((s) => (
        <View key={s.id} style={[ui.row, { alignItems: 'center' }]}>
          <Text style={{ flex: 1 }}>
            {s.students.name} <Text style={{ color: colors.textMuted }}>· chegada {formatTime(s.dropoff_eta)}{s.status === 'pending' ? ' · ainda não embarcou' : ''}</Text>
          </Text>
          {s.status === 'picked_up' && <Button title="Entregue" onPress={() => onMark('dropped_off', [s])} accessibilityLabel={`${s.students.name} entregue`} />}
        </View>
      ))}
      {mode === 'drop' && aboard.length > 1 && <Button title="Entregar todos a bordo" variant="secondary" onPress={() => onMark('dropped_off', aboard)} />}
    </Card>
  );
}
