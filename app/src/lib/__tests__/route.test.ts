import { afterEach, describe, expect, it, vi } from 'vitest';
import { planRoute } from '../route';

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
