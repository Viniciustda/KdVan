import { defineConfig } from 'vitest/config';

// Os componentes são testados com react-native-web (DOM) em vez do renderizador nativo:
// cobre lógica e acessibilidade sem precisar de simulador.
export default defineConfig({
  resolve: { alias: { 'react-native': 'react-native-web' } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    css: false,
  },
});
