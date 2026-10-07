import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { friendlyError, mustList } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { joinVan } from '../../lib/vanLink';
import { useLoader } from '../../lib/useLoader';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { IconCircle } from '../ui/IconCircle';
import { Pill } from '../ui/Pill';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

type JoinRequest = { request_id: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; van_name: string; created_at: string };

/** Filho sem van: código de convite (entra direto) ou ID do motorista (envia um pedido) + situação dos pedidos. */
export function VanLinkCard({ studentId, onLinked }: { studentId: string; onLinked: () => void }) {
  const ui = useUi();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => mustList<JoinRequest>(await supabase.rpc('my_join_requests', { p_student: studentId }) as never), [studentId]);
  const { data: requests = [], reload } = useLoader(fetchRequests, {
    realtime: { name: `join-requests-${studentId}`, specs: [{ table: 'van_join_requests', filter: `student_id=eq.${studentId}` }] },
  });
  const pending = requests.filter((r) => r.status === 'pending');
  const lastRejected = requests.find((r) => r.status === 'rejected');

  async function submit() {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const r = await joinVan(studentId, text);
      if (r.kind === 'invalid') return setError(r.message);
      setText('');
      if (r.kind === 'linked') { toast.show('Filho vinculado à van.'); onLinked(); }
      else { toast.show('Pedido enviado. O motorista vai responder em breve.'); reload(); }
    } catch (e) {
      setError(friendlyError(e));
    } finally { setBusy(false); }
  }

  async function cancel(id: string) {
    const { error: e } = await supabase.rpc('cancel_join_request', { p_request: id });
    if (e) return toast.show(friendlyError(e), 'error');
    reload();
  }

  return (
    <Card tone={pending.length ? undefined : 'warn'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle name="bus" />
        <View style={{ flex: 1 }}>
          <Text style={ui.h2} accessibilityRole="header">Colocar na van</Text>
          <Text style={ui.muted}>Falta só este passo para acompanhar ao vivo.</Text>
        </View>
      </View>
      {pending.map((r) => (
        <View key={r.request_id} style={{ gap: 8 }}>
          <Pill big tone="info" icon="hourglass-outline" label={`Pedido enviado para ${r.van_name}. Aguardando o motorista.`} />
          <Button title="Cancelar pedido" variant="ghost" small onPress={() => cancel(r.request_id)} />
        </View>
      ))}
      {pending.length === 0 && lastRejected && (
        <Text style={ui.error} accessibilityLiveRegion="polite">O motorista da {lastRejected.van_name} não aceitou o pedido. Confira com ele ou tente outra van.</Text>
      )}
      <Text style={ui.muted}>Digite o <Text style={{ fontWeight: '700' }}>código de convite</Text> que o motorista enviou (entra na hora) ou o <Text style={{ fontWeight: '700' }}>ID do motorista</Text> (ele recebe um pedido para aceitar).</Text>
      <Field label="Código de convite ou ID do motorista" placeholder="ex.: 64beea7a ou A3F09C" autoCapitalize="none" autoCorrect={false}
        returnKeyType="go" value={text} onChangeText={setText} onSubmitEditing={submit} error={error} />
      <Button title="Continuar" icon="arrow-forward" loading={busy} onPress={submit} />
    </Card>
  );
}
