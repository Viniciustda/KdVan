import { useCallback, useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../lib/theme';
import type { Role } from '../lib/auth';
import { Button } from './ui/Button';
import { IconCircle } from './ui/IconCircle';
import type { IconName } from './ui/Icon';
import { Text } from './ui/Text';

type Step = { icon: IconName; title: string; body: string };

const STEPS: Record<Role, Step[]> = {
  guardian: [
    { icon: 'bus-outline', title: 'Acompanhe seu filho', body: 'Veja a van no mapa em tempo real e receba um aviso quando seu filho for buscado e quando chegar na escola ou em casa.' },
    { icon: 'hand-left-outline', title: 'Avise com um toque', body: 'Seu filho não vai hoje? Toque em “Meu filho não vai hoje” e o motorista já fica sabendo — a rota é atualizada na hora.' },
    { icon: 'calendar-outline', title: 'Flexível como a rotina', body: 'Combine dias extras, um endereço diferente (casa dos avós) e convide outro responsável para acompanhar junto.' },
  ],
  driver: [
    { icon: 'people-outline', title: 'Convide os pais', body: 'Envie o convite da van pelo WhatsApp. Os pais cadastram o filho no app e ele aparece na sua lista.' },
    { icon: 'navigate-outline', title: 'Rota sempre atualizada', body: 'O app monta a melhor rota de buscas e entregas e a recalcula sozinho quando um pai avisa que a criança não vai.' },
    { icon: 'notifications-outline', title: 'Pais tranquilos', body: 'Marque embarque e entrega com um toque. Os responsáveis são avisados.' },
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
        <View accessibilityViewIsModal style={{ backgroundColor: colors.surface, borderRadius: 28, padding: 24, gap: 14, maxWidth: 440, width: '100%', alignSelf: 'center', alignItems: 'center' }}>
          <IconCircle name={step.icon} size={84} />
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
