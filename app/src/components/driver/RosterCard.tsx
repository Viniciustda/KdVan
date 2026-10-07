import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { shortAddress } from '../../lib/format';
import { useTheme } from '../../lib/theme';
import type { RosterRow } from '../../lib/useDriverHome';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';
import { useLinks } from '../useLinks';

/** Aluno da van numa linha compacta (presença do dia + ligar); toque abre detalhes e ações. */
export function RosterCard({ r, isToday, onRemove, divider }: { r: RosterRow; day: string; isToday: boolean; onRemove: () => void; divider?: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { call } = useLinks();
  const when = isToday ? 'hoje' : 'neste dia';
  return (
    <View style={{ borderTopWidth: divider ? 1 : 0, borderTopColor: colors.border, paddingTop: divider ? 10 : 0, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${r.name}, ${open ? 'ocultar' : 'ver'} detalhes`} accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
          <Avatar name={r.name} size={40} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontWeight: '700', fontSize: 16 }} numberOfLines={1}>{r.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}
              accessibilityLabel={`${r.name} ${when}: ida ${r.to_school ? 'vai' : 'não vai'}, volta ${r.to_home ? 'vai' : 'não vai'}`}>
              <Pill label="Ida" tone={r.to_school ? 'ok' : 'danger'} icon={r.to_school ? 'checkmark' : 'close'} />
              <Pill label="Volta" tone={r.to_home ? 'ok' : 'danger'} icon={r.to_home ? 'checkmark' : 'close'} />
            </View>
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>
        {r.guardian_phone && <IconButton icon="call" tone="ok" filled label={`Ligar para o responsável de ${r.name}`} onPress={() => call(r.guardian_phone)} />}
      </View>
      {open && (
        <View style={{ gap: 6, paddingLeft: 52 }}>
          <Text style={{ color: colors.textMuted }}>🏠 {shortAddress(r.home_address)}</Text>
          <Text style={{ color: colors.textMuted }}>🏫 {r.school_name ?? 'Escola não definida'}</Text>
          <Text style={{ color: colors.textMuted }}>👤 {r.guardian_name ?? 'Responsável não informado'}{r.guardian_phone ? ` · ${r.guardian_phone}` : ''}</Text>
          <Button title="Remover da van" variant="dangerSoft" small icon="person-remove-outline" onPress={onRemove} />
        </View>
      )}
    </View>
  );
}
