import { Stack } from 'expo-router';
import { LegalScreen } from '../components/LegalScreen';
import { CONSENT_VERSION, TERMS } from '../lib/legal';

export default function Terms() {
  return (
    <>
      <Stack.Screen options={{ title: 'Termos de Uso', headerShown: true }} />
      <LegalScreen sections={TERMS} notice={`Versão ${CONSENT_VERSION}`} />
    </>
  );
}
