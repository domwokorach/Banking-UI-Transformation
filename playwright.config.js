// Playwright configuration. Tests live in tests/<category>/ and each category maps to one or more projects.
//   functional / security / accessibility / responsive / visual  -> run against the Vite dev server (source)
//   production / performance                                      -> run against `vite build` + `vite preview` (dist/)
// Reports: reports/html (HTML), reports/results.json (JSON), failure screenshots/traces in reports/test-results/.
const { defineConfig, devices } = require('@playwright/test');

const DEV_PORT = process.env.TEST_DEV_PORT || 4183;
const PROD_PORT = process.env.TEST_PROD_PORT || 4174;
const DEV = `http://localhost:${DEV_PORT}`;
const PROD = `http://localhost:${PROD_PORT}`;

// Specs that also run on Firefox, WebKit and the mobile device emulations (heavy sweeps run once, in Chromium).
const CROSS = /functional[\\/](smoke|navigation|forms|logo-and-menu)\.spec\.js/;
const PROD_ONLY = /(production|performance)[\\/]/;

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js', // *.test.js files belong to Vitest (tests/unit, tests/integration)
  outputDir: 'reports/test-results',
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}-{platform}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { outputFolder: 'reports/html', open: 'never' }], ['json', { outputFile: 'reports/results.json' }]],
  use: {
    baseURL: DEV,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  webServer: [
    {
      command: `npx vite --port ${DEV_PORT} --strictPort`,
      url: `${DEV}/index.html`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx vite build && npx vite preview --port ${PROD_PORT} --strictPort`,
      url: `${PROD}/index.html`,
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: PROD_ONLY },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: CROSS },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: CROSS },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, testMatch: CROSS },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] }, testMatch: CROSS },
    { name: 'production-build', use: { ...devices['Desktop Chrome'], baseURL: PROD }, testMatch: PROD_ONLY },
  ],
});
