import { describe, expect, it, vi } from 'vitest';
import { friendlyError, must, mustList } from '../errors';
import * as network from '../network';

describe('friendlyError', () => {
  it('traduz falhas de rede', () => {
    expect(friendlyError(new TypeError('Network request failed'))).toMatch(/sem conexão/i);
    expect(friendlyError(new Error('Failed to fetch'))).toMatch(/sem conexão/i);
  });

  it('usa a mensagem de conexão quando o app está offline, qualquer que seja o erro', () => {
    vi.spyOn(network, 'isOnline').mockReturnValue(false);
    expect(friendlyError(new Error('qualquer coisa'))).toMatch(/sem conexão/i);
    vi.restoreAllMocks();
  });

  it('sessão expirada e permissão negada', () => {
    expect(friendlyError(new Error('JWT expired'))).toMatch(/sessão expirou/i);
    expect(friendlyError({ message: 'permission denied for table students' })).toMatch(/permissão/i);
    expect(friendlyError(new Error('Sem acesso'))).toMatch(/permissão/i);
  });

  it('devolve a própria mensagem nos demais casos e lida com valores estranhos', () => {
    expect(friendlyError(new Error('Código de convite inválido'))).toBe('Código de convite inválido');
    expect(friendlyError(undefined)).toMatch(/algo deu errado/i);
  });
});

describe('must / mustList', () => {
  it('lançam quando há erro e devolvem os dados quando não há', () => {
    expect(() => must({ data: null, error: { message: 'boom' } })).toThrow('boom');
    expect(must({ data: { a: 1 }, error: null })).toEqual({ a: 1 });
    expect(() => mustList({ data: null, error: { message: 'x' } })).toThrow('x');
    expect(mustList({ data: null, error: null })).toEqual([]); // null vira lista vazia
  });
});
