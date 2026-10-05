import { describe, expect, it, vi } from 'vitest';
import { attends, type Override } from '../attendance';
import type { Schedule } from '../types';

// attendance.ts importa o cliente Supabase; as regras puras não precisam dele (vi.mock é içado pelo vitest).
vi.mock('../supabase', () => ({ supabase: {} }));

const sched = (weekday: number, to_school = true, to_home = true): Schedule =>
  ({ id: String(weekday), student_id: 's', weekday, to_school, to_home });

// 2026-10-05 é segunda-feira (weekday 1); 2026-10-06 terça; 2026-10-10 sábado
describe('attends', () => {
  const routine = [sched(1), sched(2, true, false)];

  it('segue a rotina semanal quando não há exceção', () => {
    expect(attends(routine, [], '2026-10-05', 'to_school')).toBe(true);
    expect(attends(routine, [], '2026-10-06', 'to_home')).toBe(false);
  });

  it('dia fora da rotina não vai', () => {
    expect(attends(routine, [], '2026-10-10', 'to_school')).toBe(false);
  });

  it('exceção "não vai" vence a rotina, só no sentido informado', () => {
    const o: Override[] = [{ student_id: 's', date: '2026-10-05', direction: 'to_school', attending: false }];
    expect(attends(routine, o, '2026-10-05', 'to_school')).toBe(false);
    expect(attends(routine, o, '2026-10-05', 'to_home')).toBe(true);
  });

  it('dia extra fora da rotina passa a valer', () => {
    const o: Override[] = [{ student_id: 's', date: '2026-10-10', direction: 'to_home', attending: true }];
    expect(attends(routine, o, '2026-10-10', 'to_home')).toBe(true);
    expect(attends(routine, o, '2026-10-10', 'to_school')).toBe(false);
  });
});
