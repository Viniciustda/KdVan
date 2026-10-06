import { describe, expect, it, vi } from 'vitest';
import { inviteMessage } from '../share';

vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, Share: { share: vi.fn() } }));
vi.mock('../ui', () => ({ notify: vi.fn() }));

describe('inviteMessage', () => {
  it('inclui o nome do aluno e o código', () => {
    const m = inviteMessage('Bia', 'abc12345');
    expect(m).toContain('Bia');
    expect(m).toContain('abc12345');
    expect(m).toContain('Tenho um código de convite');
  });
});
