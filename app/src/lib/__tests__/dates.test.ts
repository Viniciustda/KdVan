import { describe, expect, it } from 'vitest';
import { addDays, etaText, formatDay, parseDate, toDateStr } from '../dates';

describe('dates', () => {
  it('toDateStr/parseDate fazem o caminho de ida e volta no fuso local', () => {
    expect(toDateStr(parseDate('2026-10-05'))).toBe('2026-10-05');
    expect(toDateStr(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('addDays atravessa mês e ano', () => {
    expect(toDateStr(addDays(parseDate('2026-12-30'), 3))).toBe('2027-01-02');
    expect(toDateStr(addDays(parseDate('2026-03-01'), -1))).toBe('2026-02-28');
  });

  it('formatDay mostra dia da semana e data', () => {
    expect(formatDay('2026-10-05')).toBe('Seg, 05/10');
    expect(formatDay('2026-10-10')).toBe('Sáb, 10/10');
  });
});

describe('etaText', () => {
  const now = new Date(2026, 9, 5, 7, 0, 0).getTime();
  const at = (min: number) => new Date(now + min * 60000).toISOString();

  it('minutos relativos para o futuro próximo', () => {
    expect(etaText(at(8), now)).toBe('em ~8 min (07:08)');
  });
  it('agora quando já passou ou é imediato', () => {
    expect(etaText(at(0), now)).toBe('agora (07:00)');
    expect(etaText(at(-5), now)).toBe('agora (06:55)');
  });
  it('só o horário quando falta uma hora ou mais', () => {
    expect(etaText(at(90), now)).toBe('08:30');
  });
  it('vazio sem horário', () => {
    expect(etaText(null, now)).toBe('');
  });
});
