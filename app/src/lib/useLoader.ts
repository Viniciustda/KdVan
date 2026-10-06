import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { friendlyError } from './errors';
import { onReconnect } from './network';
import { useLatest } from './useLatest';
import { useRealtime } from './useRealtime';

type Spec = { table: string; filter?: string };

export type LoaderState<T> = {
  data: T | undefined;
  /** Verdadeiro só na primeira carga (ainda sem dados). */
  loading: boolean;
  /** Erro da última tentativa quando ainda não há dados para mostrar. */
  error: string | null;
  /** Erro de uma atualização em segundo plano (os dados antigos continuam na tela). */
  staleError: string | null;
  refreshing: boolean;
  /** Puxar para atualizar. */
  refresh: () => Promise<void>;
  /** Recarrega sem indicador (após uma ação do usuário). */
  reload: () => Promise<void>;
  /** Substitui os dados localmente (atualização otimista). */
  setData: (updater: (prev: T | undefined) => T | undefined) => void;
};

/**
 * Carrega dados com estados de carregamento/erro, e recarrega sozinho quando:
 * o foco volta à tela, a conexão é restabelecida ou chega mudança em tempo real (com debounce).
 * `fetcher` deve LANÇAR em caso de erro (use `must`/`mustList`).
 */
export function useLoader<T>(
  fetcher: () => Promise<T>,
  opts: { realtime?: { name: string; specs: Spec[]; enabled?: boolean }; focus?: boolean; deps?: readonly unknown[]; enabled?: boolean } = {},
): LoaderState<T> {
  const { realtime, focus = true, deps = [], enabled = true } = opts;
  const fetchRef = useLatest(fetcher);
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [staleError, setStaleError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  const hasData = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const run = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const result = await fetchRef.current();
      if (!mounted.current || mine !== seq.current) return; // resposta antiga
      hasData.current = true;
      setDataState(result);
      setError(null);
      setStaleError(null);
    } catch (e) {
      if (!mounted.current || mine !== seq.current) return;
      const msg = friendlyError(e);
      if (hasData.current) setStaleError(msg); else setError(msg);
    } finally {
      if (mounted.current && mine === seq.current) { setLoading(false); setRefreshing(false); }
    }
  }, [fetchRef]);

  const depsKey = JSON.stringify(deps);
  useEffect(() => {
    if (!enabled) return;
    hasData.current = false;
    setLoading(true);
    setError(null);
    run();
  }, [run, depsKey, enabled]);

  // volta o foco à tela: atualiza em silêncio
  const firstFocus = useRef(true);
  useFocusEffect(useCallback(() => {
    if (!focus || !enabled) return;
    if (firstFocus.current) { firstFocus.current = false; return; }
    run();
  }, [focus, enabled, run]));

  // conexão restabelecida
  useEffect(() => (enabled ? onReconnect(() => { run(); }) : undefined), [enabled, run]);

  // tempo real (com debounce para juntar rajadas de eventos)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useRealtime(realtime?.name ?? 'noop', realtime?.specs ?? [], (table) => {
    if (table === '__reconnect__') return; // já tratado acima (onReconnect)
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { run(); }, 250);
  }, !!realtime && (realtime.enabled ?? true) && enabled);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const refresh = useCallback(async () => { setRefreshing(true); await run(); }, [run]);
  const setData = useCallback((updater: (prev: T | undefined) => T | undefined) => setDataState((p) => updater(p)), []);

  return { data, loading, error, staleError, refreshing, refresh, reload: run, setData };
}
