import { supabase } from './supabase';
import { parseDate } from './dates';
import type { Direction, Schedule } from './types';

export type Override = { student_id: string; date: string; direction: Direction; attending: boolean };

/** Mesma regra do banco: exceção do dia vence a rotina semanal. */
export function attends(schedules: Schedule[], overrides: Override[], date: string, dir: Direction): boolean {
  const o = overrides.find((x) => x.date === date && x.direction === dir);
  if (o) return o.attending;
  const s = schedules.find((x) => x.weekday === parseDate(date).getDay());
  if (!s) return false;
  return dir === 'to_school' ? s.to_school : s.to_home;
}

export async function setAttendance(studentId: string, date: string, dir: Direction, attending: boolean, userId: string) {
  const { error } = await supabase.from('schedule_overrides').upsert(
    { student_id: studentId, date, direction: dir, attending, created_by: userId },
    { onConflict: 'student_id,date,direction' },
  );
  if (error) throw error;
}

/** Volta ao padrão da rotina semanal apagando a exceção. */
export async function clearOverride(studentId: string, date: string, dir: Direction) {
  const { error } = await supabase.from('schedule_overrides').delete()
    .eq('student_id', studentId).eq('date', date).eq('direction', dir);
  if (error) throw error;
}
