import { useCallback, useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../lib/theme';
import type { Role } from '../lib/auth';
import { Button } from './ui/Button';
import { Text } from './ui/Text';

type Step = { emoji: string; title: string; body: string };

const STEPS: Record<Role, Step[]> = {
  guardian: [
    { emoji: '🚐', title: 'Acompanhe seu filho', body: 'Veja a van no mapa em tempo real e receba um aviso quando seu filho for buscado e quando chegar na escola ou em casa.' },
    { emoji: '👆', title: 'Avise com um toque', body: 'Seu filho não vai hoje? Toque em “Meu filho não vai hoje” e o motorista já fica sabendo — a rota é atualizada na hora.' },
    { emoji: '🗓️', title: 'Flexível como a rotina', body: 'Combine dias extras, um endereço diferente (casa dos avós) e convide outro responsável para acompanhar junto.' },
  ],
  driver: [
    { emoji: '🧒', title: 'Cadastre seus alunos', body: 'Registre cada aluno ou passe o código da van aos pais. Quem ainda não usa o app pode assumir depois com um código.' },
    { emoji: '🧭', title: 'Rota sempre atualizada', body: 'O app monta a melhor rota de buscas e entregas e a recalcula sozinho quando um pai avisa que a criança não vai.' },
    { emoji: '📣', title: 'Pais tranquilos', body: 'Marque embarque e entrega com um toque. Os responsáveis são avisados e você pode mandar avisos de atraso em segundos.' },
  ],
};

const key = (role: Role) => `onboarded_v1:${role}`;

/** Controla se o onboarding deve aparecer (só na primeira vez de cada perfil neste aparelho). */
export function useOnboarding(role: Role | undefined) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!role) return;
    let cancelled = false;
    AsyncStorage.getItem(key(role)).then((v) => { if (!cancelled && !v) setVisible(true); }).catch(() => {});
    return () => { cancelled = true; };
  }, [role]);
  const finish = useCallback(() => {
    setVisible(false);
    if (role) AsyncStorage.setItem(key(role), '1').catch(() => {});
  }, [role]);
  return { visible, finish };
}

export function Onboarding({ role, visible, onFinish }: { role: Role; visible: boolean; onFinish: () => void }) {
  const { colors } = useTheme();
  const [i, setI] = useState(0);
  const steps = STEPS[role];
  const last = i === steps.length - 1;
  const step = steps[i];
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onFinish}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 24 }}>
        <View accessibilityViewIsModal style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 24, gap: 14, alignItems: 'center' }}>
          <Text style={{ fontSize: 56 }}>{step.emoji}</Text>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '800', textAlign: 'center' }}>{step.title}</Text>
          <Text style={{ textAlign: 'center', color: colors.textMuted, fontSize: 16, lineHeight: 22 }}>{step.body}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Passo ${i + 1} de ${steps.length}`}>
            {steps.map((_, n) => <View key={n} style={{ width: n === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: n === i ? colors.primary : colors.borderStrong }} />)}
          </View>
          <View style={{ alignSelf: 'stretch', gap: 8 }}>
            <Button title={last ? 'Começar' : 'Próximo'} onPress={() => (last ? onFinish() : setI(i + 1))} />
            {!last && <Button title="Pular" variant="ghost" onPress={onFinish} />}
          </View>
        </View>
      </View>
    </Modal>
  );
}
