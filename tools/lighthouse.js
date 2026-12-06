// Lighthouse audits of the production build (dist/) for each page, mobile and desktop profiles.
// Usage: npm run build && npm run lighthouse     → reports/lighthouse/*.html and reports/lighthouse-summary.json
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const root = path.join(__dirname, '..');
const PORT = Number(process.env.LIGHTHOUSE_PORT) || 4190;
const PAGES = ['index', 'dashboard', 'statement'];

(async () => {
  const { default: lighthouse } = await import('lighthouse');
  const chromeLauncher = await import('chrome-launcher');
  const { preview } = await import('vite');
  const server = await preview({ configFile: path.join(root, 'vite.config.mjs'), preview: { port: PORT, strictPort: true } });
  const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] });
  fs.mkdirSync(path.join(root, 'reports/lighthouse'), { recursive: true });
  const rows = [];
  try {
    for (const form of ['mobile', 'desktop']) {
      for (const name of PAGES) {
        const config =
          form === 'desktop'
            ? {
                extends: 'lighthouse:default',
                settings: {
                  formFactor: 'desktop',
                  screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
                  throttling: {
                    rttMs: 40,
                    throughputKbps: 10240,
                    cpuSlowdownMultiplier: 1,
                    requestLatencyMs: 0,
                    downloadThroughputKbps: 0,
                    uploadThroughputKbps: 0,
                  },
                },
              }
            : undefined;
        const r = await lighthouse(
          `http://localhost:${PORT}/${name}.html`,
          { port: chrome.port, output: 'html', logLevel: 'error' },
          config,
        );
        fs.writeFileSync(path.join(root, `reports/lighthouse/${name}-${form}.html`), r.report);
        const c = r.lhr.categories;
        const a = r.lhr.audits;
        const row = {
          page: `${name}.html`,
          profile: form,
          performance: Math.round(c.performance.score * 100),
          accessibility: Math.round(c.accessibility.score * 100),
          bestPractices: Math.round(c['best-practices'].score * 100),
          seo: Math.round(c.seo.score * 100),
          FCP_ms: Math.round(a['first-contentful-paint'].numericValue),
          LCP_ms: Math.round(a['largest-contentful-paint'].numericValue),
          TBT_ms: Math.round(a['total-blocking-time'].numericValue),
          CLS: +a['cumulative-layout-shift'].numericValue.toFixed(3),
          failedAudits: Object.values(a)
            .filter(
              (x) =>
                x.score !== null &&
                x.score < 1 &&
                x.scoreDisplayMode !== 'informative' &&
                x.scoreDisplayMode !== 'notApplicable' &&
                x.scoreDisplayMode !== 'manual',
            )
            .map((x) => x.id),
        };
        rows.push(row);
        console.log(JSON.stringify(row));
      }
    }
  } finally {
    await chrome.kill();
    await server.close();
  }
  fs.writeFileSync(
    path.join(root, 'reports/lighthouse-summary.json'),
    JSON.stringify({ date: new Date().toISOString(), target: 'production build (dist/), localhost, simulated throttling', rows }, null, 2),
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
