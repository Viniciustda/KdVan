import { Linking, View } from 'react-native';
import { formatDay } from '../../lib/dates';
import { shareCode } from '../../lib/share';
import { useTheme, useUi } from '../../lib/theme';
import type { Direction } from '../../lib/types';
import type { RosterRow } from '../../lib/useDriverHome';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

/** Aluno da van: contato do responsável, presença do dia e, se ainda sem responsável no app, controle e código. */
export function RosterCard({ r, day, isToday, onToggleDay, onRemove }: {
  r: RosterRow; day: string; isToday: boolean; onToggleDay: (dir: Direction) => void; onRemove: () => void;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>{r.name}</Text>
      <Text style={ui.muted}>{r.home_address}</Text>
      <Text style={ui.muted}>Escola: {r.school_name ?? 'não definida'}</Text>
      <Text>{isToday ? 'Hoje' : formatDay(day)}: ida {r.to_school ? '✅' : '❌'} · volta {r.to_home ? '✅' : '❌'}</Text>
      <Text style={ui.muted}>Responsável: {r.guardian_name ?? 'não informado'}{r.guardian_phone ? ` · ${r.guardian_phone}` : ''}</Text>
      {r.unclaimed && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>⏳ Responsável ainda não entrou no app · código {r.claim_code}</Text>
          <View style={ui.row}>
            {(['to_school', 'to_home'] as Direction[]).map((dir) => {
              const on = dir === 'to_school' ? r.to_school : r.to_home;
              return <Chip key={dir} flex={1} selected={on} label={`${dir === 'to_school' ? 'Ida' : 'Volta'}: ${on ? 'vai' : 'não vai'}`} onPress={() => onToggleDay(dir)} />;
            })}
          </View>
          <Button title="Enviar código ao responsável" variant="secondary" onPress={() => shareCode(r.name, r.claim_code ?? '')} />
        </View>
      )}
      <View style={ui.row}>
        {r.guardian_phone && <Button flex={1} title="Ligar" variant="secondary" onPress={() => Linking.openURL(`tel:${r.guardian_phone}`)} />}
        <Button flex={1} title="Remover da van" variant="secondary" onPress={onRemove} />
      </View>
    </Card>
  );
}
