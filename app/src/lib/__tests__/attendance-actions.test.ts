import { beforeEach, describe, expect, it, vi } from 'vitest';

import { goesAnyDirection, setDayAttendance, type Override } from '../attendance';
import type { Schedule } from '../types';

// vi.mock é içado pelo vitest e vale mesmo declarado depois dos imports
const calls: { op: string; table: string; args?: unknown }[] = [];
vi.mock('../supabase', () => {
  const chain = (op: string, table: string, args?: unknown) => {
    calls.push({ op, table, args });
    const r: Record<string, unknown> = { error: null };
    r.eq = () => r;
    return r;
  };
  return { supabase: { from: (table: string) => ({
    upsert: (args: unknown) => Promise.resolve(chain('upsert', table, args)),
    delete: () => chain('delete', table),
  }) } };
});


const sched = (weekday: number): Schedule => ({ id: String(weekday), student_id: 's', weekday, to_school: true, to_home: true });
const base = { studentId: 's', userId: 'u', date: '2026-10-05', dir: 'to_school' as const }; // segunda (weekday 1)

beforeEach(() => { calls.length = 0; });

describe('setDayAttendance', () => {
  it('apaga a exceção quando o desejado coincide com a rotina', async () => {
    await setDayAttendance({ ...base, want: true, schedules: [sched(1)], overrides: [] });
    expect(calls.map((c) => c.op)).toEqual(['delete']);
  });

  it('grava exceção quando diverge da rotina ("não vai")', async () => {
    await setDayAttendance({ ...base, want: false, schedules: [sched(1)], overrides: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ op: 'upsert', table: 'schedule_overrides', args: { attending: false, direction: 'to_school' } });
  });

  it('grava dia extra fora da rotina', async () => {
    await setDayAttendance({ ...base, want: true, schedules: [sched(2)], overrides: [] });
    expect(calls[0]).toMatchObject({ op: 'upsert', args: { attending: true } });
  });

  it('mantém a exceção (não apaga) quando há local alternativo no dia', async () => {
    const ov: Override[] = [{ student_id: 's', date: '2026-10-05', direction: 'to_school', attending: false, alt_lat: -23.5, alt_lng: -46.6, alt_label: 'Vovó' }];
    await setDayAttendance({ ...base, want: true, schedules: [sched(1)], overrides: ov });
    expect(calls.map((c) => c.op)).toEqual(['upsert']);
  });
});

describe('goesAnyDirection', () => {
  it('é verdadeiro se vai em qualquer sentido', () => {
    const ov: Override[] = [{ student_id: 's', date: '2026-10-05', direction: 'to_school', attending: false }];
    expect(goesAnyDirection([sched(1)], ov, '2026-10-05')).toBe(true); // ainda vai na volta
    const both: Override[] = [...ov, { student_id: 's', date: '2026-10-05', direction: 'to_home', attending: false }];
    expect(goesAnyDirection([sched(1)], both, '2026-10-05')).toBe(false);
  });
});
