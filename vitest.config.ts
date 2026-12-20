import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**',
        'src/services/**',
        'src/i18n/i18n.ts',
        'src/audio/logic/**',
        'src/game/entities/**',
        'src/game/levels/*/logic.ts',
        'src/game/game-state.ts',
        'src/console-api/**',
        'src/art/pixelart.ts',
      ],
      exclude: ['**/*.test.ts', '**/*.fake.ts', 'src/services/types.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { lines: 85, statements: 85, functions: 85, branches: 75 },
    },
  },
});
