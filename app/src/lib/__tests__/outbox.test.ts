import { describe, expect, it } from 'vitest';
import { createOutbox, overlay, type Storage } from '../outbox';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } };
}

describe('outbox', () => {
  it('enfileira e persiste na ordem', async () => {
    const storage = memoryStorage();
    const a = createOutbox(storage);
    await a.enqueue({ ids: ['1'], status: 'picked_up', at: 't1' });
    await a.enqueue({ ids: ['2'], status: 'skipped', at: 't2' });
    // outra instância (app reaberto) enxerga a mesma fila
    const list = await createOutbox(storage).list();
    expect(list.map((o) => o.ids[0])).toEqual(['1', '2']);
  });

  it('envia tudo quando há conexão e esvazia a fila', async () => {
    const o = createOutbox(memoryStorage());
    await o.enqueue({ ids: ['1'], status: 'picked_up', at: 't1' });
    await o.enqueue({ ids: ['2'], status: 'dropped_off', at: 't2' });
    const sent: string[] = [];
    const rest = await o.flush(async (op) => { sent.push(op.ids[0]); return 'ok'; });
    expect(sent).toEqual(['1', '2']);
    expect(rest).toEqual([]);
    expect(await o.list()).toEqual([]);
  });

  it('para no primeiro "retry" e mantém o restante, preservando a ordem', async () => {
    const o = createOutbox(memoryStorage());
    for (const id of ['1', '2', '3']) await o.enqueue({ ids: [id], status: 'picked_up', at: id });
    const rest = await o.flush(async (op) => (op.ids[0] === '2' ? 'retry' : 'ok'));
    expect(rest.map((x) => x.ids[0])).toEqual(['2', '3']);
    expect((await o.list()).map((x) => x.ids[0])).toEqual(['2', '3']);
  });

  it('descarta ações recusadas de vez sem travar a fila', async () => {
    const o = createOutbox(memoryStorage());
    await o.enqueue({ ids: ['1'], status: 'picked_up', at: 't1' });
    await o.enqueue({ ids: ['2'], status: 'picked_up', at: 't2' });
    const rest = await o.flush(async (op) => (op.ids[0] === '1' ? 'drop' : 'ok'));
    expect(rest).toEqual([]);
  });

  it('tolera armazenamento corrompido', async () => {
    const storage = memoryStorage();
    await storage.setItem('outbox_v1', '{não é json');
    expect(await createOutbox(storage).list()).toEqual([]);
  });
});

describe('overlay', () => {
  const stops = [
    { id: 'a', status: 'pending' as const, completed_at: null },
    { id: 'b', status: 'pending' as const, completed_at: null },
  ];

  it('mostra o efeito das ações pendentes e mantém o resto', () => {
    const r = overlay(stops, [{ key: 'k', ids: ['a'], status: 'picked_up', at: 'T' }]);
    expect(r[0]).toMatchObject({ id: 'a', status: 'picked_up', completed_at: 'T' });
    expect(r[1]).toBe(stops[1]);
  });

  it('a ação mais recente vence', () => {
    const r = overlay(stops, [
      { key: '1', ids: ['a'], status: 'picked_up', at: 'T1' },
      { key: '2', ids: ['a'], status: 'dropped_off', at: 'T2' },
    ]);
    expect(r[0]).toMatchObject({ status: 'dropped_off', completed_at: 'T2' });
  });

  it('sem ações devolve a mesma lista', () => {
    expect(overlay(stops, [])).toBe(stops);
  });
});
