const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}{ext}',
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173' },
  webServer: { command: 'node tools/serve.js', url: 'http://localhost:4173/index.html', reuseExistingServer: true },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@cross/ },
    { name: 'webkit-mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' }, grep: /@cross/ },
  ],
});
