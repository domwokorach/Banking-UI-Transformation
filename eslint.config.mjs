import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default [
  { ignores: ['dist/**', 'reports/**', 'node_modules/**'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { sourceType: 'module', globals: globals.browser } },
  {
    files: ['tests/**/*.js', 'tools/**/*.js', 'playwright*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser } },
  },
  // Vitest suites and their helpers are ES modules (jsdom provides the browser globals).
  {
    files: ['tests/unit/**/*.js', 'tests/integration/**/*.js', 'tests/support/unit-helpers.js', 'tests/support/vitest-setup.js'],
    languageOptions: { sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
  },
  { files: ['*.mjs'], languageOptions: { globals: globals.node } },
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }] } },
  prettier,
];
