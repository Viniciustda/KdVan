import { afterEach, describe, expect, it, vi } from 'vitest';
import { DWELL_SECONDS, fallbackRoute, haversine, planRoute, planTrip, routeInOrder } from '../route';

afterEach(() => vi.restoreAllMocks());

function mockOsrm(waypointIdx: number[], legDurations: number[]) {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    json: async () => ({
      code: 'Ok',
      waypoints: waypointIdx.map((waypoint_index) => ({ waypoint_index })),
      trips: [{ duration: legDurations.reduce((a, b) => a + b, 0), legs: legDurations.map((duration) => ({ duration })),
        geometry: { coordinates: [[-46.6, -23.5], [-46.7, -23.6]] } }],
    }),
  })));
}

describe('planRoute', () => {
  const p = (n: number) => ({ lat: -23 - n / 100, lng: -46 - n / 100 });

  it('devolve vazio sem paradas e não chama a rede', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const r = await planRoute(p(0), []);
    expect(r.order).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it('reordena as paradas conforme o OSRM e calcula o ETA acumulado', async () => {
    // entrada: [start, A, B, escola]; viagem otimizada visita B antes de A
    mockOsrm([0, 2, 1, 3], [100, 200, 300]);
    const r = await planRoute(p(0), [p(1), p(2)], p(3));
    expect(r.order).toEqual([1, 0]); // B (índice 1) primeiro
    expect(r.etaSeconds).toEqual([300, 100]); // A chega após 100+200, B após 100
    expect(r.totalSeconds).toBe(600);
    expect(r.geometry[0]).toEqual([-23.5, -46.6]);
  });

  it('propaga erro do OSRM', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ code: 'NoRoute', message: 'sem rota' }) })));
    await expect(planRoute(p(0), [p(1)])).rejects.toThrow('sem rota');
  });
});


describe('planTrip (várias escolas)', () => {
  const p = (n: number) => ({ lat: -23 - n / 100, lng: -46 - n / 100 });

  it('busca primeiro, entrega depois, somando as esperas nos ETAs', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url);
      // fase A (trip): entradas [start, h1, h2]; visita h2 antes de h1. legs 10 e 20
      if (url.includes('/trip/')) {
        return { json: async () => ({ code: 'Ok', waypoints: [{ waypoint_index: 0 }, { waypoint_index: 2 }, { waypoint_index: 1 }],
          trips: [{ duration: 30, legs: [{ duration: 10 }, { duration: 20 }], geometry: { coordinates: [[-46.1, -23.1]] } }] }) };
      }
      // fase B (route): ordem fixa de escolas, legs 5 e 7
      return { json: async () => ({ code: 'Ok', routes: [{ duration: 12, legs: [{ duration: 5 }, { duration: 7 }], geometry: { coordinates: [[-46.2, -23.2]] } }] }) };
    }));
    const plan = await planTrip(p(0), [p(1), p(2)], [p(3), p(4)], { fixedDropoffOrder: true });
    expect(plan.pickupOrder).toEqual([1, 0]);
    expect(plan.pickupEta).toEqual([30 + DWELL_SECONDS, 10]);
    const afterA = 30 + 2 * DWELL_SECONDS;
    expect(plan.dropoffOrder).toEqual([0, 1]);
    expect(plan.dropoffEta).toEqual([afterA + 5, afterA + 12 + DWELL_SECONDS]);
    expect(plan.geometry).toHaveLength(2);
    // a fase B parte do último ponto de busca (h1 = índice 0 => p(1))
    expect(calls[1]).toContain(`${p(1).lng},${p(1).lat};`);
  });

  it('routeInOrder preserva a ordem informada', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ code: 'Ok',
      routes: [{ duration: 9, legs: [{ duration: 4 }, { duration: 5 }], geometry: { coordinates: [] } }] }) })));
    const r = await routeInOrder(p(0), [p(1), p(2)]);
    expect(r.order).toEqual([0, 1]);
    expect(r.etaSeconds).toEqual([4, 9]);
  });
});


describe('contingência sem servidor de rotas', () => {
  const p = (lat: number, lng: number) => ({ lat, lng });

  it('haversine: ~111 km por grau de latitude', () => {
    expect(Math.round(haversine(p(0, 0), p(1, 0)) / 1000)).toBe(111);
  });

  it('visita pelo vizinho mais próximo e acumula o tempo', () => {
    const start = p(0, 0);
    const far = p(0, 0.05), near = p(0, 0.01);
    const r = fallbackRoute(start, [far, near]);
    expect(r.order).toEqual([1, 0]);           // o mais perto primeiro
    expect(r.etaSeconds[1]).toBeGreaterThan(0);
    expect(r.etaSeconds[0]).toBeGreaterThan(r.etaSeconds[1]);
    expect(r.geometry).toHaveLength(3);
  });

  it('mantém a ordem dada quando fixa (ex.: horário das escolas)', () => {
    const r = fallbackRoute(p(0, 0), [p(0, 0.05), p(0, 0.01)], true);
    expect(r.order).toEqual([0, 1]);
  });

  it('planTrip usa a contingência quando o OSRM falha', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const plan = await planTrip(p(0, 0), [p(0, 0.02), p(0, 0.01)], [p(0.01, 0.02)]);
    expect(plan.pickupOrder).toEqual([1, 0]);
    expect(plan.dropoffOrder).toEqual([0]);
    expect(plan.totalSeconds).toBeGreaterThan(0);
  });

  it('lista vazia não quebra', () => {
    expect(fallbackRoute(p(0, 0), [])).toMatchObject({ order: [], totalSeconds: 0 });
  });
});
