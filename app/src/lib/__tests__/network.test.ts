import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOnline, netFetch, onReconnect } from '../network';

afterEach(() => vi.unstubAllGlobals());

describe('netFetch', () => {
  it('marca offline quando a requisição falha e relança o erro', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Network request failed'); }));
    await expect(netFetch('https://x.test')).rejects.toThrow('Network request failed');
    expect(isOnline()).toBe(false);
  });

  it('volta a online e avisa quem assinou a reconexão', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('x'); }));
    await netFetch('https://x.test').catch(() => {});
    const cb = vi.fn();
    const off = onReconnect(cb);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true }) as Response));
    await netFetch('https://x.test');
    expect(isOnline()).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
    await netFetch('https://x.test'); // já online: não dispara de novo
    expect(cb).toHaveBeenCalledTimes(1);
    off();
  });
});
