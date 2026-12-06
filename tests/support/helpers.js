// Shared helpers for the QA suite.
const PAGES = [
  { name: 'entry', path: 'index.html' },
  { name: 'dashboard', path: 'dashboard.html' },
  { name: 'statement', path: 'statement.html' },
  { name: 'statement-esaver', path: 'statement.html?account=esaver' },
  { name: 'statement-platinum', path: 'statement.html?account=platinum' },
];
const APP_PAGES = PAGES.filter((p) => p.name !== 'entry');

const VIEWPORTS = {
  'mobile-320': { width: 320, height: 640 },
  'mobile-375': { width: 375, height: 812 },
  'tablet-768': { width: 768, height: 1024 },
  'tablet-1024': { width: 1024, height: 768 },
  'desktop-1280': { width: 1280, height: 800 },
  'fullhd-1920': { width: 1920, height: 1080 },
  'uhd4k-3840': { width: 3840, height: 2160 },
};

/** Collects console errors, uncaught exceptions, failed/4xx-5xx requests and off-origin requests. */
function watch(page) {
  const log = { errors: [], failed: [], external: [] };
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log.errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => log.failed.push(`${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.failed.push(`${r.status()} ${r.url()}`);
  });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!/^(data|blob):/.test(u.protocol) && u.hostname !== 'localhost') log.external.push(r.url());
  });
  return log;
}

/** Navigate and wait until JS-rendered content has hydrated. */
async function open(page, path) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  if (!path.startsWith('index')) await page.locator('.account, .txn-row').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

module.exports = { PAGES, APP_PAGES, VIEWPORTS, watch, open };
