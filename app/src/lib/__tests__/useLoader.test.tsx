import { act, renderHook, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useLoader } from '../useLoader';

// vi.mock é içado pelo vitest, então vale mesmo depois dos imports
vi.mock('../supabase', () => ({ supabase: { channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {} } }));
vi.mock('expo-router', () => ({ useFocusEffect: (cb: () => void) => { useEffect(cb, [cb]); } }));

describe('useLoader', () => {
  it('começa carregando e entrega os dados', async () => {
    const { result } = renderHook(() => useLoader(async () => 'ok', { focus: false }));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBe('ok');
    expect(result.current.error).toBeNull();
  });

  it('erro na primeira carga: mostra a mensagem e permite tentar de novo', async () => {
    let fail = true;
    const fetcher = vi.fn(async () => { if (fail) throw new Error('boom'); return 42; });
    const { result } = renderHook(() => useLoader(fetcher, { focus: false }));
    await waitFor(() => expect(result.current.error).toBe('boom'));
    expect(result.current.data).toBeUndefined();

    fail = false;
    await act(async () => { await result.current.reload(); });
    await waitFor(() => expect(result.current.data).toBe(42));
    expect(result.current.error).toBeNull();
  });

  it('falha numa atualização: mantém os dados antigos e sinaliza staleError', async () => {
    let fail = false;
    const fetcher = vi.fn(async () => { if (fail) throw new Error('rede caiu'); return 'v1'; });
    const { result } = renderHook(() => useLoader(fetcher, { focus: false }));
    await waitFor(() => expect(result.current.data).toBe('v1'));
    fail = true;
    await act(async () => { await result.current.reload(); });
    expect(result.current.data).toBe('v1');
    expect(result.current.error).toBeNull();
    expect(result.current.staleError).toBe('rede caiu');
  });

  it('ignora respostas antigas (a última chamada vence)', async () => {
    const resolvers: ((v: string) => void)[] = [];
    const fetcher = vi.fn(() => new Promise<string>((res) => { resolvers.push(res); }));
    const { result } = renderHook(() => useLoader(fetcher, { focus: false }));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    act(() => { void result.current.reload(); });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    await act(async () => { resolvers[1]('novo'); });
    await act(async () => { resolvers[0]('velho'); }); // chegou atrasada
    expect(result.current.data).toBe('novo');
  });

  it('recarrega quando as dependências mudam', async () => {
    const fetcher = vi.fn(async () => 'x');
    const { rerender } = renderHook(({ d }) => useLoader(fetcher, { deps: [d], focus: false }), { initialProps: { d: 1 } });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    rerender({ d: 2 });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  });

  it('setData faz atualização otimista local', async () => {
    const { result } = renderHook(() => useLoader(async () => 1, { focus: false }));
    await waitFor(() => expect(result.current.data).toBe(1));
    act(() => result.current.setData((p) => (p ?? 0) + 10));
    expect(result.current.data).toBe(11);
  });
});
