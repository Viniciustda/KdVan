import { describe, expect, it } from 'vitest';
import { firstName, plural, shortAddress } from '../format';
import { formatLongDay, greeting } from '../dates';

describe('format', () => {
  it('shortAddress põe a rua antes do número', () => {
    expect(shortAddress('1500, Rua Augusta, Consolação, São Paulo')).toBe('Rua Augusta, 1500');
    expect(shortAddress('Praça da República, São Paulo')).toBe('Praça da República, São Paulo');
    expect(shortAddress(null)).toBe('');
  });
  it('firstName e plural', () => {
    expect(firstName('  Ana Clara Souza ')).toBe('Ana');
    expect(plural(1, 'aluno', 'alunos')).toBe('1 aluno');
    expect(plural(3, 'aluno', 'alunos')).toBe('3 alunos');
  });
  it('data por extenso e saudação', () => {
    expect(formatLongDay('2026-10-07')).toBe('quarta-feira, 7 de outubro');
    expect(greeting(new Date(2026, 9, 7, 8))).toBe('Bom dia');
    expect(greeting(new Date(2026, 9, 7, 14))).toBe('Boa tarde');
    expect(greeting(new Date(2026, 9, 7, 20))).toBe('Boa noite');
  });
});
