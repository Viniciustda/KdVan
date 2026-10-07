import { useState } from 'react';
import { View } from 'react-native';
import { friendlyError } from '../../lib/errors';
import type { GuardianRow } from '../../lib/useChild';
import { shareMessage } from '../../lib/share';
import { supabase } from '../../lib/supabase';
import { useTheme, useUi } from '../../lib/theme';
import { confirmAction } from '../../lib/ui';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ListRow } from '../ui/ListRow';
import { Section } from '../ui/Section';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';

export function GuardiansSection({ studentId, studentName, guardians, userId, isOwner, onChanged, onLeft }: {
  studentId: string; studentName: string; guardians: GuardianRow[]; userId: string; isOwner: boolean; onChanged: () => void; onLeft: () => void;
}) {
  const ui = useUi();
  const { colors } = useTheme();
  const toast = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function invite() {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('create_guardian_invite', { p_student: studentId });
    setBusy(false);
    if (error) return toast.show(friendlyError(error), 'error');
    const c = data as string;
    setCode(c);
    // já abre o compartilhamento: é para isso que o código existe
    const message = `Use o código ${c} no app Transporte Escolar (Tenho um código de convite) para acompanhar ${studentName} comigo. Vale por 7 dias.`;
    if ((await shareMessage(message)) === 'copied') toast.show('Convite copiado. Cole no WhatsApp ou SMS.');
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
      <Section title="Responsáveis" />
      <Card>
        {guardians.map((g, i) => (
          <ListRow key={g.guardian_id} divider={i > 0} left={<Avatar name={g.full_name} size={38} />}
            title={`${g.full_name}${g.guardian_id === userId ? ' (você)' : ''}`}
            subtitle={[g.is_owner ? 'Principal' : 'Acompanha', g.phone].filter(Boolean).join(' · ')}
            right={!g.is_owner && (isOwner || g.guardian_id === userId)
              ? <Button small variant="ghost" title={g.guardian_id === userId ? 'Sair' : 'Remover'} onPress={() => remove(g)} />
              : undefined} />
        ))}
        {isOwner && (
          <>
            <Button title="Convidar outro responsável" icon="person-add-outline" variant="secondary" loading={busy} onPress={invite} />
            {code && (
              <View style={{ backgroundColor: colors.primarySoft, borderRadius: 14, padding: 12, gap: 4, alignItems: 'center' }}>
                <Text style={{ color: colors.primaryText, fontSize: 13 }}>Código (vale 7 dias, uso único)</Text>
                <Text selectable style={{ fontSize: 26, fontWeight: '800', letterSpacing: 3, color: colors.primaryText }}>{code}</Text>
              </View>
            )}
            <Text style={[ui.muted, { fontSize: 13 }]}>A outra pessoa vê a viagem ao vivo e recebe os mesmos avisos.</Text>
          </>
        )}
      </Card>
    </>
  );
}
