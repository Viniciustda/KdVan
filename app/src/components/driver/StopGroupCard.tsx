import { View } from 'react-native';
import { formatTime } from '../../lib/dates';
import { shortAddress } from '../../lib/format';
import { useTheme, useUi } from '../../lib/theme';
import type { Group } from '../../lib/tripPlan';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';

type Mark = (status: 'picked_up' | 'dropped_off' | 'skipped', stops: Group['stops']) => void;

/** Um local da rota (casa ou escola) com os alunos a buscar ou a entregar nele. O primeiro da fila fica em destaque. */
export function StopGroupCard({ mode, index, group, onMark, onNavigate, showNavigate }: {
  mode: 'pickup' | 'drop'; index: number; group: Group; onMark: Mark; onNavigate: () => void; showNavigate: boolean;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const { place, stops } = group;
  const aboard = stops.filter((s) => s.status === 'picked_up');
  const current = index === 0;

  return (
    <Card tone={current ? 'warn' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: current ? colors.primary : colors.mutedSoft }}>
          <Text style={{ fontWeight: '800', color: current ? colors.onPrimary : colors.textMuted }}>{index + 1}</Text>
        </View>
        <Icon name={place.kind === 'school' ? 'school' : 'home'} size={18} color={colors.textMuted} />
        <Text style={{ flex: 1, fontWeight: '700', fontSize: 16 }} accessibilityRole="header" numberOfLines={2}>{place.label}</Text>
        {current && <Pill tone="warn" label="Próxima" />}
      </View>
      {showNavigate && <Button title="Navegar até aqui" icon="navigate" variant="secondary" onPress={onNavigate} />}

      {mode === 'pickup' && stops.map((s) => (
        <View key={s.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar name={s.students.name} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>{s.students.name} <Text style={{ color: colors.textMuted, fontWeight: '400' }}>· previsto {formatTime(s.eta)}</Text></Text>
              {place.kind === 'home' && <Text style={[ui.muted, { fontSize: 13 }]} numberOfLines={1}>{s.alt_lat != null ? `📍 ${shortAddress(s.alt_label)}` : shortAddress(s.students.home_address)}</Text>}
            </View>
          </View>
          <View style={ui.row}>
            <Button flex={2} title="Embarcou" icon="checkmark" variant={current ? 'primary' : 'soft'} onPress={() => onMark('picked_up', [s])} accessibilityLabel={`${s.students.name} embarcou`} />
            <Button flex={1} title="Pular" variant="secondary" onPress={() => onMark('skipped', [s])} accessibilityLabel={`Pular ${s.students.name}`} />
          </View>
        </View>
      ))}
      {mode === 'pickup' && stops.length > 1 && <Button title="Todos embarcaram" icon="checkmark-done" variant="secondary" onPress={() => onMark('picked_up', stops)} />}

      {mode === 'drop' && stops.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar name={s.students.name} size={36} />
          <Text style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }}>{s.students.name}</Text>
            <Text style={{ color: colors.textMuted }}> · chegada {formatTime(s.dropoff_eta)}{s.status === 'pending' ? ' · ainda não embarcou' : ''}</Text>
          </Text>
          {s.status === 'picked_up' && <Button small title="Entregue" icon="checkmark" variant={current ? 'primary' : 'soft'} onPress={() => onMark('dropped_off', [s])} accessibilityLabel={`${s.students.name} entregue`} />}
        </View>
      ))}
      {mode === 'drop' && aboard.length > 1 && <Button title="Entregar todos a bordo" icon="checkmark-done" variant="secondary" onPress={() => onMark('dropped_off', aboard)} />}
    </Card>
  );
}
