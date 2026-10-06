import { useCallback, useEffect, useMemo, useState } from 'react';
import { friendlyError, must, mustList } from './errors';
import { isOnline, onReconnect } from './network';
import { outbox, overlay, type OutboxOp } from './outbox';
import { supabase } from './supabase';
import type { Stop } from './tripPlan';
import type { Trip, Van } from './types';
import { useLoader } from './useLoader';

type TripData = { trip: Trip; van: Van; stops: Stop[] };

/**
 * Viagem, van e paradas (com tempo real). O que o motorista marca sem conexão fica numa fila local,
 * aparece na tela na hora (overlay) e é enviado quando a rede volta.
 */
export function useTrip(id: string) {
  const [ops, setOps] = useState<OutboxOp[]>([]);

  const fetchTrip = useCallback(async (): Promise<TripData> => {
    const trip = must(await supabase.from('trips').select('*').eq('id', id).single()) as Trip;
    const [van, stops] = await Promise.all([
      supabase.from('vans').select('*').eq('id', trip.van_id).single().then((r) => must(r) as Van),
      supabase.from('trip_stops')
        .select('*, students(name, home_address, home_lat, home_lng, school_start, school_end, schools(name, address, lat, lng))')
        .eq('trip_id', id).order('position').then((r) => mustList<unknown>(r) as Stop[]),
    ]);
    return { trip, van, stops };
  }, [id]);

  const loader = useLoader(fetchTrip, {
    deps: [id],
    realtime: { name: `trip-${id}`, specs: [{ table: 'trip_stops', filter: `trip_id=eq.${id}` }] },
  });
  const { reload } = loader;

  const stops = useMemo(() => overlay(loader.data?.stops ?? [], ops), [loader.data?.stops, ops]);

  const flush = useCallback(async () => {
    const rest = await outbox.flush(async (op) => {
      const { error } = await supabase.from('trip_stops').update({ status: op.status, completed_at: op.at }).in('id', op.ids);
      if (!error) return 'ok';
      return isOnline() ? 'drop' : 'retry'; // recusado pelo servidor: descarta; sem conexão: tenta depois
    });
    setOps(rest);
    reload();
  }, [reload]);

  useEffect(() => { outbox.list().then((l) => { setOps(l); if (l.length && isOnline()) flush(); }); }, [flush]);
  useEffect(() => onReconnect(flush), [flush]);

  /** Marca paradas; sem conexão, guarda na fila e segue. Devolve uma mensagem de erro (ou null). */
  async function mark(list: Stop[], status: 'picked_up' | 'dropped_off' | 'skipped'): Promise<string | null> {
    const at = new Date().toISOString();
    const ids = list.map((s) => s.id);
    const { error } = await supabase.from('trip_stops').update({ status, completed_at: at }).in('id', ids);
    if (error) {
      if (!isOnline()) { setOps(await outbox.enqueue({ ids, status, at })); return null; }
      return friendlyError(error);
    }
    reload();
    return null;
  }

  return { ...loader, trip: loader.data?.trip, van: loader.data?.van, stops, ops, mark };
}
