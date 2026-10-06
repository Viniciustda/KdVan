import { useState } from 'react';
import { Linking, View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import type { JoinRequestRow } from '../../lib/useDriverHome';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

/** Pedidos de pais para colocar o filho na van: aceitar entra na lista, recusar avisa o responsável. */
export function JoinRequests({ requests, onChanged }: { requests: JoinRequestRow[]; onChanged: () => void }) {
  const ui = useUi();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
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
      <Text style={ui.h2} accessibilityRole="header">Pedidos para entrar ({requests.length})</Text>
      {requests.map((r) => (
        <Card key={r.request_id} tone="info">
          <Text style={{ fontWeight: '700', fontSize: 16 }}>{r.student_name}</Text>
          <Text style={ui.muted}>{r.home_address}</Text>
          {r.school_name && <Text style={ui.muted}>Escola: {r.school_name}</Text>}
          <Text style={ui.muted}>Responsável: {r.guardian_name ?? 'não informado'}{r.guardian_phone ? ` · ${r.guardian_phone}` : ''}</Text>
          <View style={ui.row}>
            <Button flex={1} title="Aceitar" loading={busyId === r.request_id} onPress={() => answer(r, true)} />
            <Button flex={1} title="Recusar" variant="secondary" disabled={busyId === r.request_id} onPress={() => answer(r, false)} />
          </View>
          {r.guardian_phone && <Button title="Ligar para o responsável" variant="ghost" onPress={() => Linking.openURL(`tel:${r.guardian_phone}`)} />}
        </Card>
      ))}
    </>
  );
}
