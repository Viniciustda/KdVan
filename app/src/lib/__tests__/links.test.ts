import { describe, expect, it, vi } from 'vitest';
import { directionsUrl, openUrlSafe, telUrl } from '../links';

// vi.mock é içado para antes dos imports

const openURL = vi.fn();
vi.mock('react-native', () => ({ Linking: { openURL: (u: string) => openURL(u) } }));

describe('links', () => {
  it('telUrl limpa o número e recusa lixo', () => {
    expect(telUrl('(11) 99999-0001')).toBe('tel:11999990001');
    expect(telUrl('+55 11 99999-0001')).toBe('tel:+5511999990001');
    expect(telUrl('123')).toBeNull();
    expect(telUrl(null)).toBeNull();
  });

  it('openUrlSafe não lança quando o aparelho não abre o link', async () => {
    openURL.mockRejectedValueOnce(new Error('Unable to open URL: tel:11999990001'));
    await expect(openUrlSafe('tel:11999990001')).resolves.toBe(false);
    openURL.mockResolvedValueOnce(true);
    await expect(openUrlSafe('tel:11999990001')).resolves.toBe(true);
  });

  it('directionsUrl monta a rota de carro', () => {
    expect(directionsUrl(-23.5, -46.6)).toContain('destination=-23.5,-46.6&travelmode=driving');
  });
});
