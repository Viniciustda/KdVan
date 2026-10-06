import { describe, expect, it } from 'vitest';
import type { TripPlan } from '../route';
import { byDropOrder, byPickupOrder, groupStops, homePlace, nearbyGroup, planInput, planPatches, schoolPlace, type Stop } from '../tripPlan';

function stop(id: string, over: Partial<Stop> = {}, student: Partial<Stop['students']> = {}): Stop {
  return {
    id, trip_id: 't', student_id: `st-${id}`, position: 1, status: 'pending', eta: null, completed_at: null, picked_at: null, dropped_at: null,
    drop_position: null, dropoff_eta: null, alt_label: null, alt_lat: null, alt_lng: null,
    students: {
      name: `Aluno ${id}`, home_address: 'rua', home_lat: -23.5, home_lng: -46.6, school_start: null, school_end: null,
      schools: { name: 'Escola A', address: null, lat: -23.55, lng: -46.65 }, ...student,
    },
    ...over,
  };
}

describe('lugares', () => {
  it('usa o local alternativo do dia no lugar da casa', () => {
    const p = homePlace(stop('1', { alt_lat: -23.9, alt_lng: -46.9, alt_label: 'Casa da vovó' }));
    expect(p).toMatchObject({ kind: 'home', lat: -23.9, lng: -46.9 });
    expect(p.label).toContain('Casa da vovó');
  });

  it('sem escola cadastrada, cai para a casa com aviso no rótulo', () => {
    const p = schoolPlace(stop('1', {}, { schools: null }));
    expect(p.kind).toBe('home');
    expect(p.label).toContain('escola não definida');
  });
});

describe('groupStops', () => {
  it('junta alunos da mesma escola e separa casas diferentes', () => {
    const stops = [stop('1'), stop('2'), stop('3', {}, { schools: { name: 'Escola B', address: null, lat: -23.7, lng: -46.7 } })];
    expect(groupStops(stops, schoolPlace)).toHaveLength(2);
    expect(groupStops(stops, homePlace)).toHaveLength(3); // casa é por aluno
  });
});

describe('planInput', () => {
  const b = { schools: { name: 'B', address: null, lat: -23.7, lng: -46.7 } };

  it('ida: com horário em todas as escolas, as entregas ficam por horário de entrada', () => {
    const stops = [stop('1', {}, { school_start: '07:30' }), stop('2', {}, { ...b, school_start: '07:00' })];
    const r = planInput(stops, true);
    expect(r.fixedDrop).toBe(true);
    expect(r.drops.map((g) => g.place.label)).toEqual(['B', 'Escola A']);
  });

  it('ida: basta uma escola sem horário para voltar à otimização livre', () => {
    const stops = [stop('1', {}, { school_start: '07:30' }), stop('2', {}, b)];
    expect(planInput(stops, true).fixedDrop).toBe(false);
  });

  it('volta: a ordem fixa vale para as buscas (horário de saída)', () => {
    const stops = [stop('1', {}, { school_end: '12:30' }), stop('2', {}, { ...b, school_end: '12:00' })];
    const r = planInput(stops, false);
    expect(r.fixedPickup).toBe(true);
    expect(r.pickups.map((g) => g.place.label)).toEqual(['B', 'Escola A']);
  });

  it('quem já está a bordo só entra nas entregas', () => {
    const stops = [stop('1', { status: 'picked_up' }), stop('2')];
    const r = planInput(stops, true);
    expect(r.pickups.flatMap((g) => g.stops.map((s) => s.id))).toEqual(['2']);
    expect(r.drops.flatMap((g) => g.stops.map((s) => s.id)).sort()).toEqual(['1', '2']);
  });
});

describe('planPatches / ordenação', () => {
  it('grava posição e ETA de busca e de entrega por parada', () => {
    const stops = [stop('1'), stop('2')];
    const input = planInput(stops, true); // 2 casas, 1 escola
    const plan: TripPlan = { pickupOrder: [1, 0], pickupEta: [600, 300], dropoffOrder: [0], dropoffEta: [900], geometry: [], totalSeconds: 900 };
    const patch = planPatches(input, plan, 0);
    expect(patch.get('1')).toMatchObject({ position: 2, drop_position: 1 });
    expect(patch.get('2')).toMatchObject({ position: 1, drop_position: 1 });
    expect(new Date(patch.get('2')!.eta as string).getTime()).toBe(300_000);
    expect(new Date(patch.get('1')!.dropoff_eta as string).getTime()).toBe(900_000);
  });

  it('ordena os grupos pelo que foi gravado', () => {
    const g = groupStops([stop('1', { position: 2 }), stop('2', { position: 1 })], homePlace);
    expect([...g].sort(byPickupOrder).map((x) => x.stops[0].id)).toEqual(['2', '1']);
    const d = groupStops([stop('1', { drop_position: 2 }), stop('2', { drop_position: null })], homePlace);
    expect([...d].sort(byDropOrder).map((x) => x.stops[0].id)).toEqual(['1', '2']); // sem posição vai por último
  });
});


describe('nearbyGroup (chegada assistida)', () => {
  const groups = groupStops([stop('1'), stop('2', {}, { home_lat: -23.51, home_lng: -46.61 })], homePlace);

  it('sem posição, não sugere nada', () => {
    expect(nearbyGroup(null, groups)).toBeNull();
  });

  it('dentro do raio devolve o local mais próximo', () => {
    // ~11 m da casa do aluno 1
    expect(nearbyGroup({ lat: -23.5001, lng: -46.6 }, groups)?.stops[0].id).toBe('1');
  });

  it('fora do raio não sugere', () => {
    expect(nearbyGroup({ lat: -23.505, lng: -46.605 }, groups, 80)).toBeNull();
  });

  it('com dois locais no raio escolhe o mais perto', () => {
    const close = groupStops([stop('a', {}, { home_lat: -23.5, home_lng: -46.6 }), stop('b', {}, { home_lat: -23.50005, home_lng: -46.6 })], homePlace);
    expect(nearbyGroup({ lat: -23.50004, lng: -46.6 }, close, 100)?.stops[0].id).toBe('b');
  });
});
