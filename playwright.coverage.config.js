// Playwright run that records Chromium JS + CSS coverage against the Vite dev server (npm run test:coverage:e2e).
// Same tests, same expectations as playwright.config.js; only Chromium, no production-build server, separate output.
const { defineConfig } = require('@playwright/test');
const base = require('./playwright.config.js');

process.env.E2E_COVERAGE = '1';

module.exports = defineConfig({
  ...base,
  outputDir: 'reports/test-results-coverage',
  reporter: [['list'], ['json', { outputFile: 'reports/results-coverage.json' }]],
  globalSetup: require.resolve('./tests/support/coverage-global-setup.js'),
  globalTeardown: require.resolve('./tests/support/coverage-global-teardown.js'),
  // --bypass-lock: a developer's own `npm run dev` on another port must not prevent the coverage run from starting.
  webServer: base.webServer.slice(0, 1).map((w) => ({ ...w, command: `${w.command} --bypass-lock` })),
  projects: base.projects.filter((p) => p.name === 'chromium'),
});
