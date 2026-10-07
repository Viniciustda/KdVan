import { useCallback } from 'react';
import { directionsUrl, openUrlSafe, telUrl } from '../lib/links';
import { useToast } from './ui/Toast';

/** Ligar e navegar com aviso amigável quando o aparelho não consegue (ex.: iPad, simulador, computador). */
export function useLinks() {
  const toast = useToast();
  const call = useCallback(async (phone: string | null | undefined) => {
    const url = telUrl(phone);
    if (!url || !(await openUrlSafe(url))) toast.show(`Não foi possível ligar deste aparelho. Número: ${phone ?? '—'}`, 'info');
  }, [toast]);
  const navigate = useCallback(async (lat: number, lng: number) => {
    if (!(await openUrlSafe(directionsUrl(lat, lng)))) toast.show('Não foi possível abrir o mapa neste aparelho.', 'error');
  }, [toast]);
  return { call, navigate };
}
