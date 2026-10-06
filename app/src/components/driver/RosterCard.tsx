import { Linking, View } from 'react-native';
import { formatDay } from '../../lib/dates';
import { useUi } from '../../lib/theme';
import type { RosterRow } from '../../lib/useDriverHome';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Aluno da van: contato do responsável e presença do dia. */
export function RosterCard({ r, day, isToday, onRemove }: { r: RosterRow; day: string; isToday: boolean; onRemove: () => void }) {
  const ui = useUi();
  return (
    <Card>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>{r.name}</Text>
      <Text style={ui.muted}>{r.home_address}</Text>
      <Text style={ui.muted}>Escola: {r.school_name ?? 'não definida'}</Text>
      <Text>{isToday ? 'Hoje' : formatDay(day)}: ida {r.to_school ? '✅' : '❌'} · volta {r.to_home ? '✅' : '❌'}</Text>
      <Text style={ui.muted}>Responsável: {r.guardian_name ?? 'não informado'}{r.guardian_phone ? ` · ${r.guardian_phone}` : ''}</Text>
      <View style={ui.row}>
        {r.guardian_phone && <Button flex={1} title="Ligar" variant="secondary" onPress={() => Linking.openURL(`tel:${r.guardian_phone}`)} />}
        <Button flex={1} title="Remover da van" variant="secondary" onPress={onRemove} />
      </View>
    </Card>
  );
}
