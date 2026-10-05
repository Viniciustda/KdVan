import { afterEach, describe, expect, it, vi } from 'vitest';
import { geocode } from '../geocode';

afterEach(() => vi.unstubAllGlobals());

describe('geocode', () => {
  it('converte a resposta do Nominatim e restringe ao Brasil', async () => {
    const f = vi.fn(async () => ({ ok: true, json: async () => [{ lat: '-23.56', lon: '-46.65', display_name: 'Av. Paulista, SP' }] }));
    vi.stubGlobal('fetch', f);
    const r = await geocode('Avenida Paulista 1578');
    expect(r).toEqual([{ lat: -23.56, lng: -46.65, label: 'Av. Paulista, SP' }]);
    const url = (f.mock.calls[0] as unknown as [string])[0];
    expect(url).toContain('countrycodes=br');
    expect(url).toContain(encodeURIComponent('Avenida Paulista 1578'));
  });

  it('lança erro claro quando o serviço falha', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => [] })));
    await expect(geocode('x')).rejects.toThrow('Falha ao buscar o endereço');
  });

  it('lista vazia quando nada é encontrado', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [] })));
    expect(await geocode('rua inexistente')).toEqual([]);
  });
});
