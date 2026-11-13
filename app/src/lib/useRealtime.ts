import { useEffect } from 'react';
import { useLatest } from './useLatest';
import { supabase } from './supabase';
import { onReconnect } from './network';

type Spec = { table: string; filter?: string };

// supabase.channel() reaproveita um canal de mesmo nome, e removeChannel é assíncrono: numa remontagem rápida
// receberíamos o canal antigo, já inscrito, e .on() lançaria erro. Cada inscrição ganha um nome próprio.
let seq = 0;

/** Escuta mudanças do Postgres (respeitando RLS) e chama `onChange` com o payload. */
export function useRealtime(name: string, specs: Spec[], onChange: (table: string, payload: any) => void, enabled = true) {
  const cb = useLatest(onChange);
  const key = JSON.stringify(specs);

  useEffect(() => {
    if (!enabled) return;
    let ch = supabase.channel(`${name}:${++seq}`);
    for (const s of JSON.parse(key) as Spec[]) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: s.table, filter: s.filter } as any,
        (p) => cb.current(s.table, p));
    }
    // ao concluir a inscrição, avisa a tela para se atualizar: eventos ocorridos durante a inscrição não chegam por aqui
    ch.subscribe((status) => { if (status === 'SUBSCRIBED') cb.current('__subscribed__', null); });
    const off = onReconnect(() => cb.current('__reconnect__', null));
    return () => { off(); supabase.removeChannel(ch); };
  }, [name, key, enabled, cb]);
}
