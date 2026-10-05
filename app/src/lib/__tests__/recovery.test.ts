import { describe, expect, it, vi } from 'vitest';
import { parseRecoveryParams } from '../recovery';

// vi.mock é içado pelo vitest, então vale mesmo declarado depois dos imports
vi.mock('../supabase', () => ({ supabase: {} }));

describe('parseRecoveryParams', () => {
  it('lê tokens do fluxo implícito (#access_token&refresh_token&type=recovery)', () => {
    const r = parseRecoveryParams('transporteescolar://reset-password#access_token=AAA&refresh_token=BBB&type=recovery&expires_in=3600');
    expect(r).toEqual({ accessToken: 'AAA', refreshToken: 'BBB' });
  });

  it('ignora fragmentos que não são de recuperação (ex.: login por magic link)', () => {
    expect(parseRecoveryParams('http://localhost:8081/#access_token=A&refresh_token=B&type=signup')).toBeNull();
  });

  it('lê o código do fluxo PKCE apenas na rota de recuperação', () => {
    expect(parseRecoveryParams('http://localhost:8081/reset-password?code=XYZ')).toEqual({ code: 'XYZ' });
    expect(parseRecoveryParams('http://localhost:8081/outra?code=XYZ')).toBeNull();
  });

  it('devolve nulo sem URL ou sem parâmetros', () => {
    expect(parseRecoveryParams(null)).toBeNull();
    expect(parseRecoveryParams('')).toBeNull();
    expect(parseRecoveryParams('http://localhost:8081/reset-password')).toBeNull();
  });
});
