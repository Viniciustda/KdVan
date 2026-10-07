import { describe, expect, it } from 'vitest';
import { liveStatus, pickTrip } from '../liveStatus';
import type { Trip, TripStop } from '../types';

const trip = (over: Partial<Trip> = {}): Trip => ({ id: 't', van_id: 'v', date: '2026-10-05', direction: 'to_school', status: 'in_progress', ...over });
const stop = (over: Partial<TripStop> = {}): TripStop => ({
  id: 's', trip_id: 't', student_id: 'a', position: 0, status: 'pending', eta: null, completed_at: null, drop_position: null,
  dropoff_eta: null, picked_at: null, dropped_at: null, alt_label: null, alt_lat: null, alt_lng: null, ...over,
});
const NOW = new Date('2026-10-05T07:00:00').getTime();

describe('liveStatus', () => {
  it('van a caminho mostra a previsão em minutos', () => {
    const s = liveStatus(trip(), stop({ eta: new Date(NOW + 8 * 60000).toISOString() }), NOW);
    expect(s.kind).toBe('coming');
    expect(s.text).toMatch(/^Van a caminho da sua casa · previsto em ~8 min/);
    expect(s.short).toMatch(/^Van a caminho · em ~8 min/);
  });

  it('a bordo e entregue', () => {
    const at = new Date('2026-10-05T07:10:00').toISOString();
    expect(liveStatus(trip(), stop({ status: 'picked_up', completed_at: at }), NOW).text).toBe('Seu filho foi buscado às 07:10 e está a caminho da escola');
    expect(liveStatus(trip({ direction: 'to_home' }), stop({ status: 'dropped_off', completed_at: at }), NOW).short).toBe('Chegou em casa às 07:10');
  });

  it('viagem encerrada sem entrega é alerta', () => {
    expect(liveStatus(trip({ status: 'completed' }), stop({ status: 'picked_up' }), NOW).kind).toBe('unconfirmed');
  });

  it('pickTrip prefere a viagem em andamento', () => {
    const done = trip({ id: 'a', status: 'completed' });
    const live = trip({ id: 'b', direction: 'to_home' });
    expect(pickTrip([done, live])?.id).toBe('b');
    expect(pickTrip([done])?.id).toBe('a');
    expect(pickTrip([trip({ status: 'scheduled' })])).toBeUndefined();
  });
});
