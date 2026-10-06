import { describe, expect, it } from 'vitest';
import { formatDuration, minutesBetween, summarizeStops } from '../tripStats';

describe('minutesBetween', () => {
  it('calcula minutos e arredonda', () => {
    expect(minutesBetween('2026-10-06T07:00:00Z', '2026-10-06T07:22:20Z')).toBe(22);
  });
  it('devolve nulo com dado faltando ou ordem invertida', () => {
    expect(minutesBetween(null, '2026-10-06T07:00:00Z')).toBeNull();
    expect(minutesBetween('2026-10-06T08:00:00Z', '2026-10-06T07:00:00Z')).toBeNull();
  });
});

describe('formatDuration', () => {
  it('formata minutos, horas e ausência', () => {
    expect(formatDuration(22)).toBe('22 min');
    expect(formatDuration(65)).toBe('1 h 05 min');
    expect(formatDuration(null)).toBe('—');
  });
});

describe('summarizeStops', () => {
  it('conta entregues, ausências e pendências, com tempo médio a bordo', () => {
    const r = summarizeStops([
      { status: 'dropped_off', picked_at: '2026-10-06T07:00:00Z', dropped_at: '2026-10-06T07:20:00Z' },
      { status: 'dropped_off', picked_at: '2026-10-06T07:10:00Z', dropped_at: '2026-10-06T07:40:00Z' },
      { status: 'skipped', picked_at: null, dropped_at: null },
      { status: 'picked_up', picked_at: '2026-10-06T07:15:00Z', dropped_at: null },
      { status: 'pending', picked_at: null, dropped_at: null },
    ]);
    expect(r).toEqual({ delivered: 2, skipped: 1, unconfirmed: 2, avgOnboardMinutes: 25 });
  });
  it('sem entregas, não inventa média', () => {
    expect(summarizeStops([{ status: 'skipped', picked_at: null, dropped_at: null }]).avgOnboardMinutes).toBeNull();
  });
});
