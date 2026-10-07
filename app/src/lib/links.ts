import { Linking } from 'react-native';

/** "tel:+5511999990001" a partir de um telefone digitado de qualquer jeito; null se não parece um número. */
export function telUrl(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/[^\d+]/g, '');
  return digits.replace(/\D/g, '').length >= 8 ? `tel:${digits}` : null;
}

/** Link do Google Maps com rota de carro até o ponto. */
export const directionsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

/** Abre um link sem nunca lançar (aparelho sem telefone, sem app de mapas…). Devolve se conseguiu. */
export async function openUrlSafe(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
