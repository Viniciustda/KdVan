import { View } from 'react-native';
import { plural } from '../../lib/format';
import { useTheme, useUi } from '../../lib/theme';
import type { Direction, Trip } from '../../lib/types';
import type { RosterRow } from '../../lib/useDriverHome';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { IconCircle } from '../ui/IconCircle';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';

const TITLE: Record<Direction, string> = { to_school: 'Ida', to_home: 'Volta' };
const ROUTE: Record<Direction, string> = { to_school: 'Casa → escola', to_home: 'Escola → casa' };

/**
 * Ida ou volta do dia: quem vai e o botão de iniciar/continuar.
 * `next` destaca a viagem que o motorista deve fazer agora (a primeira ainda não concluída).
 */
export function DirectionCard({ dir, roster, trip, isToday, closed, onStart, busy, next }: {
  dir: Direction; roster: RosterRow[]; trip?: Trip; isToday: boolean; closed: boolean; onStart: () => void; busy: boolean; next?: boolean;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const going = roster.filter((r) => (dir === 'to_school' ? r.to_school : r.to_home));
  const done = trip?.status === 'completed';
  const live = trip?.status === 'in_progress';
  const names = going.map((r) => r.name.split(' ')[0]).join(', ');
  return (
    <Card tone={next && !done ? 'warn' : undefined} style={done ? { opacity: 0.85 } : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle name={dir === 'to_school' ? 'school' : 'home'} tone={done ? 'ok' : live ? 'info' : 'warn'} />
        <View style={{ flex: 1 }}>
          <Text style={ui.h2} accessibilityRole="header">{TITLE[dir]}</Text>
          <Text style={ui.muted}>{ROUTE[dir]} · {plural(going.length, 'aluno', 'alunos')} {isToday ? 'hoje' : 'neste dia'}</Text>
        </View>
        {done && <Pill tone="ok" icon="checkmark" label="Feita" />}
        {live && <Pill tone="info" icon="radio-button-on" label="Agora" />}
      </View>
      {going.length > 0 && !done && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row' }}>
            {going.slice(0, 5).map((r, i) => (
              <View key={r.student_id} style={{ marginLeft: i ? -10 : 0, borderRadius: 16, borderWidth: 2, borderColor: colors.surface }}>
                <Avatar name={r.name} size={28} />
              </View>
            ))}
          </View>
          <Text style={[ui.muted, { flex: 1, fontSize: 13 }]} numberOfLines={1}>{names}</Text>
        </View>
      )}
      {!isToday || closed ? null : done ? (
        <Text style={{ color: colors.ok, fontWeight: '600' }}>Viagem concluída ✓</Text>
      ) : (
        <Button title={trip ? 'Continuar viagem' : 'Iniciar viagem'} icon={trip ? 'play' : 'navigate'} loading={busy}
          variant={next || live ? 'primary' : 'secondary'} disabled={going.length === 0 && !trip} onPress={onStart} />
      )}
    </Card>
  );
}
