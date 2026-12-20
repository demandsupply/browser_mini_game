import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const pureGlobs = [
  'src/core/**/*.ts',
  'src/game/entities/**/*.ts',
  'src/game/levels/*/logic.ts',
  'src/game/levels/*/data.ts',
  'src/audio/logic/**/*.ts',
  'src/i18n/i18n.ts',
];

const forbiddenGlobals = [
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'navigator',
  'performance',
  'setTimeout',
  'setInterval',
].map((name) => ({ name, message: 'Pure logic must not touch browser globals (PIANO 1.3).' }));

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'dist-test/**',
      'coverage/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
      'blob-report/**',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['src/core/__lint_fixture__.ts', 'src/scenes/__lint_fixture__.ts'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'no-warning-comments': ['error', { terms: ['fixme'], location: 'anywhere' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['**/*.mjs', '**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      parserOptions: { projectService: false },
      globals: Object.fromEntries(
        [
          'console',
          'process',
          'URL',
          'setTimeout',
          'clearTimeout',
          'Buffer',
          'fetch',
          'setInterval',
          'clearInterval',
        ].map((g) => [g, 'readonly']),
      ),
    },
  },
  {
    files: ['scripts/**', '*.js', '*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['src/services/console.browser.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: pureGlobs,
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-globals': ['error', ...forbiddenGlobals],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Math.random is forbidden in pure logic: use core/rng.',
        },
        {
          object: 'Date',
          property: 'now',
          message: 'Date.now is forbidden in pure logic: use the tick counter.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*'], message: 'Pure logic must not import Phaser.' },
            { group: ['**/testing/**'], message: 'Only main.ts may import src/testing.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/dom/**/*.ts'],
    ignores: ['src/dom/stage.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['phaser', 'phaser/*'], message: 'DOM code must not import Phaser.' }] },
      ],
    },
  },
  {
    files: ['src/services/*.browser.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['phaser', 'phaser/*'], message: 'Services must not import Phaser.' }] },
      ],
    },
  },
);
