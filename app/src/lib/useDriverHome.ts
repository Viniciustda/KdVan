import { useCallback, useState } from 'react';
import { useAuth } from './auth';
import { addDays, toDateStr, today } from './dates';
import { must, mustList } from './errors';
import { supabase } from './supabase';
import type { Trip, Van } from './types';
import { useLoader } from './useLoader';

export type RosterRow = {
  student_id: string; name: string; home_address: string; to_school: boolean; to_home: boolean;
  guardian_name: string | null; guardian_phone: string | null; school_name: string | null;
};
export type JoinRequestRow = {
  request_id: string; student_name: string; home_address: string; school_name: string | null;
  guardian_name: string | null; guardian_phone: string | null; created_at: string;
};
export type WeekRow = { day: string; trips_done: number; delivered: number; skipped: number; not_confirmed: number };

export type DriverHomeData = {
  van: Van | null;
  roster: RosterRow[];
  requests: JoinRequestRow[];
  trips: Trip[];
  closures: Record<string, string | null>;
  history: Trip[];
  week: WeekRow[];
};

/** Dados da tela inicial do motorista para o dia escolhido (hoje ou até 6 dias à frente). */
export function useDriverHome() {
  const { session } = useAuth();
  const realToday = today();
  const days = Array.from({ length: 7 }, (_, i) => toDateStr(addDays(new Date(), i)));
  const [day, setDay] = useState(realToday);
  const [vanId, setVanId] = useState<string | null>(null);

  const fetchAll = useCallback(async (): Promise<DriverHomeData> => {
    const van = must(await supabase.from('vans').select('*').eq('driver_id', session!.user.id).maybeSingle()) as Van | null;
    setVanId(van?.id ?? null);
    if (!van) return { van: null, roster: [], requests: [], trips: [], closures: {}, history: [], week: [] };
    const [roster, requests, trips, history, week, closureRows] = await Promise.all([
      supabase.rpc('roster_for', { p_van: van.id, p_date: day }).then((r) => mustList<RosterRow>(r as never)),
      supabase.rpc('join_requests_for', { p_van: van.id }).then((r) => mustList<JoinRequestRow>(r as never)),
      supabase.from('trips').select('*').eq('van_id', van.id).eq('date', day).then((r) => mustList<Trip>(r)),
      supabase.from('trips').select('*').eq('van_id', van.id).eq('status', 'completed').order('date', { ascending: false }).limit(10).then((r) => mustList<Trip>(r)),
      supabase.rpc('van_week_summary', { p_van: van.id }).then((r) => mustList<WeekRow>(r as never)),
      supabase.from('van_closures').select('date, reason').eq('van_id', van.id).gte('date', realToday).then((r) => mustList<{ date: string; reason: string | null }>(r)),
    ]);
    return { van, roster, requests, trips, history, week, closures: Object.fromEntries(closureRows.map((c) => [c.date, c.reason ?? null])) };
  }, [session, day, realToday]);

  const loader = useLoader(fetchAll, {
    deps: [day],
    realtime: {
      name: 'driver-home',
      enabled: !!vanId,
      specs: vanId ? [{ table: 'schedule_overrides' }, { table: 'students', filter: `van_id=eq.${vanId}` }, { table: 'van_closures', filter: `van_id=eq.${vanId}` }, { table: 'van_join_requests', filter: `van_id=eq.${vanId}` }] : [],
    },
  });
  return { ...loader, day, setDay, days, realToday, isToday: day === realToday };
}
