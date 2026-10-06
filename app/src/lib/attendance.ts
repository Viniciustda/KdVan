import { supabase } from './supabase';
import { parseDate } from './dates';
import type { Direction, Schedule } from './types';

export type Override = {
  student_id: string; date: string; direction: Direction; attending: boolean;
  alt_label?: string | null; alt_lat?: number | null; alt_lng?: number | null;
};
export type AltPlace = { label: string; lat: number; lng: number };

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

/** Define (ou limpa, com null) o local alternativo do dia, nos dois sentidos. Mantém a presença atual de cada sentido. */
export async function setAltPlace(
  studentId: string, date: string, place: AltPlace | null, attendingNow: Record<Direction, boolean>, routine: Record<Direction, boolean>, userId: string,
) {
  for (const dir of ['to_school', 'to_home'] as Direction[]) {
    const alt = place ? { alt_label: place.label, alt_lat: place.lat, alt_lng: place.lng } : { alt_label: null, alt_lat: null, alt_lng: null };
    if (!place && attendingNow[dir] === routine[dir]) {
      await clearOverride(studentId, date, dir); // sem exceção nenhuma: volta ao padrão
    } else {
      const { error } = await supabase.from('schedule_overrides').upsert(
        { student_id: studentId, date, direction: dir, attending: attendingNow[dir], created_by: userId, ...alt },
        { onConflict: 'student_id,date,direction' },
      );
      if (error) throw error;
    }
  }
}

/**
 * Define se o aluno vai em um dia/sentido, guardando só o necessário:
 * se o desejado coincide com a rotina semanal (e não há local alternativo), a exceção é apagada.
 */
export async function setDayAttendance(p: {
  studentId: string; date: string; dir: Direction; want: boolean; userId: string;
  schedules: Schedule[]; overrides: Override[];
}) {
  const routine = attends(p.schedules, [], p.date, p.dir);
  const hasAlt = p.overrides.some((o) => o.date === p.date && o.direction === p.dir && o.alt_lat != null);
  if (p.want === routine && !hasAlt) await clearOverride(p.studentId, p.date, p.dir);
  else await setAttendance(p.studentId, p.date, p.dir, p.want, p.userId);
}

/** O aluno vai em algum sentido neste dia? */
export function goesAnyDirection(schedules: Schedule[], overrides: Override[], date: string): boolean {
  return attends(schedules, overrides, date, 'to_school') || attends(schedules, overrides, date, 'to_home');
}
