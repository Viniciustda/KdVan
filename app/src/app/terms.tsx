import { LegalScreen } from '../components/LegalScreen';
import { CONSENT_VERSION, TERMS } from '../lib/legal';

export default function Terms() {
  return <LegalScreen sections={TERMS} notice={`Versão ${CONSENT_VERSION}`} />;
}
