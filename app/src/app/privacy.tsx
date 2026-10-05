import { Stack } from 'expo-router';
import { LegalScreen } from '../components/LegalScreen';
import { CONSENT_VERSION, PRIVACY } from '../lib/legal';

export default function Privacy() {
  return (
    <>
      <Stack.Screen options={{ title: 'Política de Privacidade', headerShown: true }} />
      <LegalScreen sections={PRIVACY} notice={`Versão ${CONSENT_VERSION}`} />
    </>
  );
}
