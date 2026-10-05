import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StopStatus } from './types';

/** Ação do motorista guardada enquanto não há conexão. */
export type OutboxOp = { key: string; ids: string[]; status: StopStatus; at: string };

export type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

const KEY = 'outbox_v1';

export function createOutbox(storage: Storage = AsyncStorage) {
  async function read(): Promise<OutboxOp[]> {
    try {
      const raw = await storage.getItem(KEY);
      return raw ? (JSON.parse(raw) as OutboxOp[]) : [];
    } catch { return []; }
  }
  const write = (ops: OutboxOp[]) => storage.setItem(KEY, JSON.stringify(ops));

  return {
    list: read,
    async enqueue(op: Omit<OutboxOp, 'key'>): Promise<OutboxOp[]> {
      const ops = [...(await read()), { ...op, key: `${op.at}:${Math.random().toString(36).slice(2, 8)}` }];
      await write(ops);
      return ops;
    },
    /**
     * Envia em ordem. `exec` devolve 'ok' (enviado), 'drop' (recusado de vez, ex.: permissão) ou
     * 'retry' (sem conexão: para e mantém o resto para a próxima vez).
     */
    async flush(exec: (op: OutboxOp) => Promise<'ok' | 'drop' | 'retry'>): Promise<OutboxOp[]> {
      const ops = await read();
      let i = 0;
      for (; i < ops.length; i++) {
        if ((await exec(ops[i])) === 'retry') break;
      }
      const rest = ops.slice(i);
      await write(rest);
      return rest;
    },
  };
}

export const outbox = createOutbox();

/** Aplica por cima dos dados do servidor o que ainda não foi enviado (o motorista vê o efeito na hora). */
export function overlay<T extends { id: string; status: StopStatus; completed_at: string | null }>(
  stops: T[], ops: OutboxOp[],
): T[] {
  if (ops.length === 0) return stops;
  return stops.map((s) => {
    const last = [...ops].reverse().find((o) => o.ids.includes(s.id));
    return last ? { ...s, status: last.status, completed_at: last.at } : s;
  });
}
