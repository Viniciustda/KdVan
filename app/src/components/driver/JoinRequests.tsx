import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { shortAddress } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { JoinRequestRow } from '../../lib/useDriverHome';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { Section } from '../ui/Section';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useLinks } from '../useLinks';

/** Pedidos de pais para colocar o filho na van: aceitar entra na lista, recusar avisa o responsável. */
export function JoinRequests({ requests, onChanged }: { requests: JoinRequestRow[]; onChanged: () => void }) {
  const ui = useUi();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { call } = useLinks();
  if (requests.length === 0) return null;

  async function answer(r: JoinRequestRow, approve: boolean) {
    if (busyId) return;
    setBusyId(r.request_id);
    const { error } = await supabase.rpc('answer_join_request', { p_request: r.request_id, p_approve: approve });
    setBusyId(null);
    if (error) return toast.show(friendlyError(error), 'error');
    toast.show(approve ? `${r.student_name} entrou na van.` : 'Pedido recusado.');
    onChanged();
  }

  return (
    <>
      <Section title={`Pedidos para entrar (${requests.length})`} />
      {requests.map((r) => (
        <Card key={r.request_id} tone="info">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={r.student_name} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 16 }}>{r.student_name}</Text>
              <Text style={ui.muted} numberOfLines={1}>{shortAddress(r.home_address)}{r.school_name ? ` · ${r.school_name}` : ''}</Text>
              <Text style={ui.muted} numberOfLines={1}>Responsável: {r.guardian_name ?? 'não informado'}</Text>
            </View>
            {r.guardian_phone && <IconButton icon="call" tone="ok" filled label="Ligar para o responsável" onPress={() => call(r.guardian_phone)} />}
          </View>
          <View style={ui.row}>
            <Button flex={1} title="Recusar" variant="secondary" disabled={busyId === r.request_id} onPress={() => answer(r, false)} />
            <Button flex={1} title="Aceitar" icon="checkmark" loading={busyId === r.request_id} onPress={() => answer(r, true)} />
          </View>
        </Card>
      ))}
    </>
  );
}
