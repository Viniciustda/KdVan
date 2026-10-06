import { LegalScreen } from '../components/LegalScreen';
import { CONSENT_VERSION, PRIVACY } from '../lib/legal';

export default function Privacy() {
  return <LegalScreen sections={PRIVACY} notice={`Versão ${CONSENT_VERSION}`} />;
}
