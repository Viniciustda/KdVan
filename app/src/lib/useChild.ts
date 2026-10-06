import { useCallback, useMemo, useState } from 'react';
import type { Override } from './attendance';
import { addDays, toDateStr, today } from './dates';
import { must, mustList } from './errors';
import { supabase } from './supabase';
import type { Direction, Schedule, School, Student, Trip, TripStop, Van, VanLocation } from './types';
import { useLoader } from './useLoader';
import { useRealtime } from './useRealtime';

export type GuardianRow = { guardian_id: string; full_name: string; phone: string | null; is_owner: boolean };
export type HistoryRow = { id: string; status: string; completed_at: string | null; trips: { date: string; direction: Direction } };

export type ChildData = {
  student: Student;
  school: School | null;
  knownSchools: School[];
  van: Van | null;
  schedules: Schedule[];
  overrides: Override[];
  /** data (yyyy-mm-dd) → motivo (ou null) dos dias sem transporte */
  closures: Record<string, string | null>;
  trips: Trip[];
  stops: TripStop[];
  loc: VanLocation | null;
  guardians: GuardianRow[];
  history: HistoryRow[];
};

/** Todos os dados da tela do filho, com tempo real (viagem, paradas, dias fechados) e posição da van ao vivo. */
export function useChild(id: string) {
  const day = today();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => toDateStr(addDays(new Date(), i))), []);
  const [vanId, setVanId] = useState<string | null>(null);
  const [liveLoc, setLiveLoc] = useState<VanLocation | null>(null);

  const fetchChild = useCallback(async (): Promise<ChildData> => {
    const student = must(await supabase.from('students').select('*').eq('id', id).single()) as Student;
    setVanId(student.van_id);
    const [school, knownSchools, guardians, history, schedules, overrides] = await Promise.all([
      student.school_id
        ? supabase.from('schools').select('*').eq('id', student.school_id).maybeSingle().then((r) => must(r) as School | null)
        : Promise.resolve(null),
      supabase.from('schools').select('*').order('name').then((r) => mustList<School>(r)),
      supabase.rpc('list_guardians', { p_student: id }).then((r) => mustList<GuardianRow>(r as never)),
      supabase.from('trip_stops').select('id, status, completed_at, trips(date, direction)').eq('student_id', id)
        .in('status', ['picked_up', 'dropped_off']).order('completed_at', { ascending: false }).limit(12)
        .then((r) => mustList<unknown>(r) as HistoryRow[]),
      supabase.from('schedules').select('*').eq('student_id', id).then((r) => mustList<Schedule>(r)),
      supabase.from('schedule_overrides').select('*').eq('student_id', id).gte('date', days[0]).lte('date', days[13])
        .then((r) => mustList<Override>(r)),
    ]);

    let van: Van | null = null, trips: Trip[] = [], stops: TripStop[] = [], loc: VanLocation | null = null;
    let closures: Record<string, string | null> = {};
    if (student.van_id) {
      const [v, tr, l, cl] = await Promise.all([
        supabase.from('vans').select('*').eq('id', student.van_id).single().then((r) => must(r) as Van),
        supabase.from('trips').select('*').eq('van_id', student.van_id).eq('date', day).then((r) => mustList<Trip>(r)),
        supabase.from('van_locations').select('*').eq('van_id', student.van_id).maybeSingle().then((r) => must(r) as VanLocation | null),
        supabase.from('van_closures').select('date, reason').eq('van_id', student.van_id).gte('date', days[0]).lte('date', days[13])
          .then((r) => mustList<{ date: string; reason: string | null }>(r)),
      ]);
      van = v; trips = tr; loc = l;
      closures = Object.fromEntries(cl.map((c) => [c.date, c.reason ?? null]));
      if (tr.length) {
        stops = await supabase.from('trip_stops').select('*').eq('student_id', id).in('trip_id', tr.map((t) => t.id)).then((r) => mustList<TripStop>(r));
      }
    }
    return { student, school, knownSchools, van, schedules, overrides, closures, trips, stops, loc, guardians, history };
  }, [id, day, days]);

  const loader = useLoader(fetchChild, {
    deps: [id],
    realtime: {
      name: `child-${id}`,
      enabled: !!vanId,
      specs: vanId ? [
        { table: 'trips', filter: `van_id=eq.${vanId}` },
        { table: 'trip_stops', filter: `student_id=eq.${id}` },
        { table: 'van_closures', filter: `van_id=eq.${vanId}` },
      ] : [],
    },
  });

  // posição da van: atualização direta (sem recarregar a tela toda a cada ponto de GPS)
  useRealtime(`child-loc-${id}`, vanId ? [{ table: 'van_locations', filter: `van_id=eq.${vanId}` }] : [],
    (_t, p) => { if (p?.new) setLiveLoc(p.new as VanLocation); }, !!vanId);

  const base = loader.data?.loc ?? null;
  const loc = liveLoc && (!base || liveLoc.updated_at >= base.updated_at) ? liveLoc : base;

  return { ...loader, day, days, loc };
}
