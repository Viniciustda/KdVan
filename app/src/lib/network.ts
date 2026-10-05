import { useSyncExternalStore } from 'react';

// Estado de conectividade inferido das próprias requisições (funciona igual na web e no celular).
let online = true;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

let probe: ReturnType<typeof setInterval> | null = null;

/** Enquanto offline, testa a conexão a cada 5 s para recarregar os dados assim que ela voltar. */
function startProbe() {
  if (probe) return;
  probe = setInterval(() => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    if (url) netFetch(`${url}/auth/v1/health`).catch(() => {});
  }, 5000);
}
function stopProbe() {
  if (probe) { clearInterval(probe); probe = null; }
}

function set(next: boolean) {
  if (next === online) return;
  const wasOffline = !online;
  online = next;
  if (next) stopProbe(); else startProbe();
  listeners.forEach((l) => l());
  if (next && wasOffline) reconnectListeners.forEach((l) => l());
}

export const isOnline = () => online;

/** Chama `cb` quando a conexão volta depois de uma queda. */
export function onReconnect(cb: () => void): () => void {
  reconnectListeners.add(cb);
  return () => { reconnectListeners.delete(cb); };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => online,
    () => true,
  );
}

/** fetch que atualiza o estado de conexão; erro de rede continua sendo lançado. */
export const netFetch: typeof fetch = async (input, init) => {
  try {
    const res = await fetch(input, init);
    set(true);
    return res;
  } catch (e) {
    set(false);
    throw e;
  }
};
