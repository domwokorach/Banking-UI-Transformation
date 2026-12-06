// Secrets / sensitive data scan, synthetic-data verification and visible disclaimer checks.
const { test, expect } = require('../support/fixtures');
const fs = require('fs');
const path = require('path');
const { PAGES, open } = require('../support/helpers');

const ROOT = path.join(__dirname, '..', '..');
const SRC_DIRS = ['src', 'public', 'tools'];
const TEXT = /\.(html|css|js|mjs|json|svg|md|yml)$/;
const SRC_FILES = ['package.json', 'README.md', 'vite.config.mjs', 'playwright.config.js', '.github/workflows/playwright.yml'];
const walk = (d) =>
  fs
    .readdirSync(path.join(ROOT, d), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const sources = () =>
  [...SRC_FILES, ...SRC_DIRS.flatMap(walk)]
    .filter((f) => TEXT.test(f) && !f.includes('__snapshots__') && fs.existsSync(path.join(ROOT, f)))
    .map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);

test.describe('source scan', () => {
  test('no secrets, tokens, private keys or credentials in tracked source', () => {
    const patterns = [
      /-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/,
      /AKIA[0-9A-Z]{16}/,
      /ghp_[A-Za-z0-9]{36}/,
      /sk_(live|test)_[A-Za-z0-9]{16,}/,
      /xox[baprs]-[A-Za-z0-9-]{10,}/,
      /AIza[0-9A-Za-z_-]{35}/,
      /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./,
      /(api[_-]?key|secret|passwd|password|token)\s*[:=]\s*["'][^"']{8,}["']/i,
    ];
    const hits = sources().flatMap(([f, t]) => patterns.filter((p) => p.test(t)).map((p) => `${f}: ${p}`));
    expect(hits).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, '.env'))).toBe(false);
  });

  test('no real-looking personal data: emails, phone numbers, IBANs, card numbers, sort codes', () => {
    const hits = [];
    for (const [f, t] of sources()) {
      if (/package|README|workflow/.test(f)) continue;
      const checks = {
        email: /[\w.+-]+@(?!example\.)[\w-]+\.[a-z]{2,}/gi,
        phone: /(?<!\d)(\+44|0044|0)\s?\d{3,4}\s?\d{3}\s?\d{3,4}(?!\d)/g,
        iban: /\b[A-Z]{2}\d{2}\s?[A-Z]{4}\s?\d{4}\s?\d{4}\s?\d{2,}\b/g,
        card: /\b(?:\d[ -]?){15,16}\b/g,
        sortcode: /\b\d{2}-\d{2}-\d{2}\b/g,
      };
      for (const [k, re] of Object.entries(checks)) for (const m of t.match(re) || []) hits.push(`${f}: ${k} ${m}`);
    }
    expect(hits).toEqual([]);
  });

  test('no third-party bank brands, external URLs or tracking scripts in the product source', () => {
    const hits = [];
    for (const [f, t] of sources()) {
      if (/package|README|workflow|tools\/|playwright\.config/.test(f)) continue;
      if (/lloyds|halifax|barclays|hsbc|natwest|santander|monzo|revolut/i.test(t)) hits.push(`${f}: third-party bank brand`);
      for (const m of t.match(/https?:\/\/(?!www\.w3\.org)[^\s"')<]+/g) || []) hits.push(`${f}: external URL ${m}`);
      if (/google-analytics|gtag\(|fbq\(|hotjar|segment\.com|document\.cookie/.test(t)) hits.push(`${f}: tracking/cookie code`);
      if (/\beval\(|new Function\(/.test(t)) hits.push(`${f}: eval`);
    }
    expect(hits).toEqual([]);
  });

  test('no images of third-party brands remain on disk', () => {
    const files = [...walk('src'), ...walk('public')];
    expect(files.filter((f) => /lloyds|horse|barclays|hsbc/i.test(f))).toEqual([]);
  });
});

test.describe('synthetic data', () => {
  test('fixtures use only fictional names, placeholder identifiers and round-trip as JSON', async ({ request }) => {
    const acc = await (await request.get('data/accounts.json')).json();
    const txt = JSON.stringify(acc);
    expect(txt).not.toMatch(/\b\d{8}\b/); // no 8-digit account numbers
    expect(acc.accounts.length).toBe(3);
    const t = await (await request.get('data/transactions.json')).json();
    expect(JSON.stringify(t)).not.toMatch(/\b\d{2}-\d{2}-\d{2}\b|\b\d{16}\b/);
    const text = JSON.stringify([acc, t]);
    const sample = text.match(/"description":"[^"]+"/g)?.length ?? 0;
    expect(sample).toBeGreaterThan(20);
  });

  test('page never requests credentials or personal details', async ({ page }) => {
    for (const p of PAGES.slice(0, 3)) {
      await open(page, p.path);
      await expect(
        page.locator(
          'input[type=password], input[autocomplete*="cc-"], input[autocomplete="username"], input[name*="card" i], input[name*="pin" i]',
        ),
      ).toHaveCount(0);
    }
  });

  test('no real data persists: only the demo sessionStorage key, no cookies, no localStorage', async ({ page, context }) => {
    await open(page, 'dashboard.html');
    await page.getByRole('button', { name: 'No thanks' }).click();
    const s = await page.evaluate(() => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage) }));
    expect(s.ls).toEqual([]);
    expect(s.ss.every((k) => k === 'meridian-demo-state')).toBe(true);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('demonstration disclaimer', () => {
  for (const vp of [
    { n: 'desktop', w: 1280 },
    { n: 'mobile', w: 375 },
  ]) {
    for (const p of PAGES) {
      test(`${p.name} @ ${vp.n}: demo badge, footer disclaimer and 2014 notice are visible`, async ({ page }) => {
        await page.setViewportSize({ width: vp.w, height: 800 });
        await open(page, p.path);
        await expect(page.locator('.demo-badge').first()).toBeVisible();
        await expect(page.locator('.demo-badge').first()).toContainText(/demo/i);
        const legal = page.locator('.copyright, .entry-footer__legal');
        await legal.first().scrollIntoViewIfNeeded();
        await expect(legal.first()).toBeVisible();
        await expect(legal.first()).toContainText('Demonstration only');
        await expect(legal.first()).toContainText('2014');
        await expect(legal.nth(1)).toContainText('fictional banking brand');
        await expect(legal.nth(1)).toContainText('synthetic');
        await expect(legal.nth(1)).toContainText('No real banking services');
        const box = await legal.first().boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(vp.w + 1);
      });
    }
  }
  test('disclaimer text has readable contrast (≥4.5:1) against its background', async ({ page }) => {
    for (const p of ['index.html', 'dashboard.html']) {
      await open(page, p);
      const ratio = await page.evaluate(() => {
        const el = document.querySelector('.copyright, .entry-footer__legal');
        const lum = (c) => {
          const [r, g, b] = c
            .match(/\d+(\.\d+)?/g)
            .map(Number)
            .slice(0, 3)
            .map((v) => {
              v /= 255;
              return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        let bg = el;
        let c = 'rgba(0, 0, 0, 0)';
        while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(c)) {
          c = getComputedStyle(bg).backgroundColor;
          bg = bg.parentElement;
        }
        const a = lum(getComputedStyle(el).color),
          b = lum(/rgba\(0, 0, 0, 0\)/.test(c) ? 'rgb(255,255,255)' : c);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      expect(ratio, p).toBeGreaterThanOrEqual(4.5);
    }
  });
});
