import type { StopStatus } from './types';

export type StopTimes = { status: StopStatus; picked_at: string | null; dropped_at: string | null };

/** Minutos entre dois instantes ISO (arredondado); null se algum faltar ou a ordem for inválida. */
export function minutesBetween(from: string | null, to: string | null): number | null {
  if (!from || !to) return null;
  const ms = new Date(to).getTime() - new Date(from).getTime();
  return ms < 0 ? null : Math.round(ms / 60000);
}

/** "22 min", "1 h 05 min" ou "—". */
export function formatDuration(mins: number | null): string {
  if (mins == null) return '—';
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} min`;
}

/** Resumo de uma viagem: quantos entregues, ausências, sem confirmação e o tempo médio a bordo. */
export function summarizeStops(stops: StopTimes[]) {
  const delivered = stops.filter((s) => s.status === 'dropped_off');
  const skipped = stops.filter((s) => s.status === 'skipped').length;
  const unconfirmed = stops.filter((s) => s.status === 'pending' || s.status === 'picked_up').length;
  const rides = delivered.map((s) => minutesBetween(s.picked_at, s.dropped_at)).filter((m): m is number => m != null);
  const avg = rides.length ? Math.round(rides.reduce((a, b) => a + b, 0) / rides.length) : null;
  return { delivered: delivered.length, skipped, unconfirmed, avgOnboardMinutes: avg };
}
