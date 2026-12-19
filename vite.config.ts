import { defineConfig } from 'vitest/config';

// El sitio se publica en https://<usuario>.github.io/TitulaFIAG/
export default defineConfig({
  base: '/TitulaFIAG/',
  build: { outDir: 'dist', sourcemap: false },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 30000,
  },
});
