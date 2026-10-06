import { useEffect, useState, type RefObject } from 'react';
import { friendlyError } from './errors';
import { planTrip } from './route';
import { supabase } from './supabase';
import { planInput, planPatches, type Stop } from './tripPlan';
import type { LatLng, Trip } from './types';

/**
 * Recalcula a rota (buscas e depois entregas) quando o conjunto/estado das paradas muda
 * (cancelamento, embarque, entrega) e grava ordem e horários previstos nas paradas.
 */
export function useTripPlanner(trip: Trip | undefined, vanId: string | undefined, stops: Stop[], positionRef: RefObject<LatLng | null>) {
  const [geometry, setGeometry] = useState<[number, number][]>([]);
  const [planError, setPlanError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const toSchool = trip?.direction === 'to_school';
  const planKey = stops.map((s) => `${s.id}:${s.status}`).sort().join(',');
  const active = trip?.status === 'in_progress';

  useEffect(() => {
    if (!trip || !vanId || !active) return;
    const open = stops.filter((s) => s.status === 'pending' || s.status === 'picked_up');
    if (open.length === 0) { setGeometry([]); return; }
    let cancelled = false;
    (async () => {
      try {
        const input = planInput(stops, !!toSchool);
        const pts = [...input.pickups, ...input.drops];
        const start = positionRef.current ?? pts[0].place;
        const plan = await planTrip(start, input.pickups.map((g) => g.place), input.drops.map((g) => g.place),
          { fixedPickupOrder: input.fixedPickup, fixedDropoffOrder: input.fixedDrop });
        if (cancelled) return;
        setPlanError(null);
        setGeometry(plan.geometry);
        const patches = planPatches(input, plan, Date.now());
        await Promise.all([...patches].map(([sid, p]) => supabase.from('trip_stops').update(p).eq('id', sid)));
      } catch (e) { if (!cancelled) setPlanError(friendlyError(e)); }
    })();
    return () => { cancelled = true; };
    // o conjunto de paradas é resumido por `planKey`; `stops` em si muda a cada evento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey, active, vanId, tick, positionRef]);

  return { geometry, planError, replan: () => setTick((n) => n + 1) };
}
