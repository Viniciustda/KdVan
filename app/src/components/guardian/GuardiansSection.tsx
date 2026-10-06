import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import type { GuardianRow } from '../../lib/useChild';
import { supabase } from '../../lib/supabase';
import { useUi } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

export function GuardiansSection({ studentId, guardians, userId, isOwner, onChanged, onLeft }: {
  studentId: string; guardians: GuardianRow[]; userId: string; isOwner: boolean; onChanged: () => void; onLeft: () => void;
}) {
  const ui = useUi();
  const toast = useToast();
  const [code, setCode] = useState<string | null>(null);

  async function invite() {
    const { data, error } = await supabase.rpc('create_guardian_invite', { p_student: studentId });
    if (error) return toast.show(friendlyError(error), 'error');
    setCode(data as string);
  }

  function remove(g: GuardianRow) {
    const self = g.guardian_id === userId;
    confirmAction(self ? 'Sair do acompanhamento' : 'Remover responsável',
      self ? 'Você deixará de ver este aluno.' : `${g.full_name} deixará de ver este aluno.`, async () => {
        const { error } = await supabase.rpc('remove_guardian', { p_student: studentId, p_guardian: g.guardian_id });
        if (error) return toast.show(friendlyError(error), 'error');
        if (self) onLeft(); else onChanged();
      });
  }

  return (
    <>
      <Text style={ui.h2} accessibilityRole="header">Responsáveis</Text>
      <Card>
        {guardians.map((g) => (
          <View key={g.guardian_id} style={[ui.row, { alignItems: 'center' }]}>
            <Text style={{ flex: 1 }}>
              {g.full_name}{g.is_owner ? ' (principal)' : ''}{g.guardian_id === userId ? ' — você' : ''}{g.phone ? ` · ${g.phone}` : ''}
            </Text>
            {!g.is_owner && (isOwner || g.guardian_id === userId) && (
              <Chip label={g.guardian_id === userId ? 'Sair' : 'Remover'} onPress={() => remove(g)} />
            )}
          </View>
        ))}
        {isOwner && (
          <>
            <Button title="Convidar outro responsável" variant="secondary" onPress={invite} />
            {code && <Text>Código (vale 7 dias, uso único): <Text style={{ fontWeight: '800' }} selectable>{code}</Text></Text>}
          </>
        )}
      </Card>
    </>
  );
}
