import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

const QUICK = ['Atraso de 10 minutos', 'Atraso de 20 minutos', 'Trânsito intenso, chegaremos atrasados'];

/** Avisos rápidos (ou mensagem curta) para os responsáveis das crianças ainda na viagem. */
export function NoticeForm({ tripId }: { tripId: string }) {
  const ui = useUi();
  const toast = useToast();
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(message: string) {
    if (busy || !message.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('notify_trip_guardians', { p_trip: tripId, p_message: message.trim() });
    setBusy(false);
    if (error) return toast.show(friendlyError(error), 'error');
    setCustom('');
    toast.show(`Aviso enviado a ${data} responsável(is).`);
  }

  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Avisar os pais</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {QUICK.map((m) => <Chip key={m} label={m} disabled={busy} onPress={() => send(m)} />)}
      </View>
      <Field placeholder="Outra mensagem (até 200 caracteres)" maxLength={200} value={custom} onChangeText={setCustom} returnKeyType="send" onSubmitEditing={() => send(custom)} />
      {custom.trim().length > 0 && <Button title="Enviar mensagem" variant="secondary" loading={busy} onPress={() => send(custom)} />}
    </>
  );
}
