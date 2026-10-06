import { describe, expect, it } from 'vitest';
import { classifyVanInput, inviteMessage } from '../vanLink';

describe('classifyVanInput', () => {
  it('código de 8 caracteres entra direto (minúsculas)', () => {
    expect(classifyVanInput(' 64BEEA7A ')).toEqual({ kind: 'code', value: '64beea7a' });
  });
  it('ID de 6 caracteres vira pedido (maiúsculas)', () => {
    expect(classifyVanInput('a3f09c')).toEqual({ kind: 'driverId', value: 'A3F09C' });
    expect(classifyVanInput('a3f 09c')).toEqual({ kind: 'driverId', value: 'A3F09C' });
  });
  it('outros tamanhos ou caracteres são inválidos', () => {
    for (const v of ['', '12345', '1234567', '123456789', 'zzzzzz', 'a3f09g']) expect(classifyVanInput(v).kind).toBe('bad');
  });
});

describe('inviteMessage', () => {
  it('traz código, ID e link', () => {
    const m = inviteMessage({ name: 'Van do João', invite_code: '64beea7a', public_id: 'A3F09C' });
    expect(m).toContain('64beea7a');
    expect(m).toContain('A3F09C');
    expect(m).toContain('transporteescolar://join?code=64beea7a');
  });
});
