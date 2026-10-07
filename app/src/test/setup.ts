import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Nenhum teste fala com o Supabase de verdade: este stub vale para todos (cada teste pode sobrescrevê-lo com seu vi.mock).
vi.mock('../lib/supabase', () => {
  const chain: Record<string, unknown> = {};
  const q = new Proxy(chain, { get: (_t, p) => (p === 'then' ? undefined : () => q) });
  const channel = { on() { return channel; }, subscribe() { return channel; } };
  return {
    supabase: {
      from: () => q, rpc: () => Promise.resolve({ data: null, error: null }),
      channel: () => channel, removeChannel: () => {},
      auth: { getSession: () => Promise.resolve({ data: { session: null }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    },
  };
});

// os ícones carregam fontes nativas: nos testes viram um elemento vazio
vi.mock('@expo/vector-icons/Ionicons', () => ({ default: () => null }));

// react-native-web usa APIs que o jsdom não tem
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null })) as typeof window.matchMedia;
}

afterEach(() => cleanup());
