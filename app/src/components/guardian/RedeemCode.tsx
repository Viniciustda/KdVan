import { useState } from 'react';
import { friendlyError } from '../../lib/errors';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Disclosure } from '../ui/Disclosure';
import { Field } from '../ui/Field';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

/** "Tenho um código": resgata o código do motorista (aluno pré-cadastrado) ou o convite de outro responsável. Fica recolhido. */
export function RedeemCode({ onDone }: { onDone: () => void }) {
  const ui = useUi();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (code.trim().length < 6) return setError('Digite o código completo.');
    setBusy(true); setError(null);
    const { data, error: err } = await supabase.rpc('redeem_code', { p_code: code.trim() });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    if (!data) return setError('Código inválido ou já usado. Confira com o motorista ou peça um novo ao outro responsável.');
    setCode('');
    toast.show('Pronto! Agora você acompanha seu filho.');
    onDone();
  }

  return (
    <Disclosure title="Tenho um código de convite" icon="key-outline">
      <Text style={ui.muted}>Use o código enviado por outro responsável (para acompanhar junto) ou pelo motorista que já cadastrou seu filho.</Text>
      <Field label="Código" placeholder="ex.: 60df6aa6" autoCapitalize="none" autoCorrect={false} returnKeyType="go"
        value={code} onChangeText={setCode} onSubmitEditing={submit} error={error} />
      <Button title="Acompanhar filho" variant="secondary" loading={busy} onPress={submit} />
    </Disclosure>
  );
}
