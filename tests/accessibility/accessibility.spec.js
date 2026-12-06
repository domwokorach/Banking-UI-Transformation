// Accessibility: axe-core (WCAG 2.0/2.1/2.2 A + AA rules), keyboard operation, focus visibility, target size, reflow.
const { test, expect } = require('../support/fixtures');
const AxeBuilder = require('@axe-core/playwright').default;
const fs = require('fs');
const { PAGES, open } = require('../support/helpers');

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
fs.mkdirSync('reports/axe', { recursive: true });

for (const vp of [
  { n: 'desktop', w: 1280, h: 800 },
  { n: 'mobile', w: 375, h: 812 },
]) {
  for (const p of PAGES) {
    test(`axe WCAG 2.2 AA: ${p.name} @ ${vp.n}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await open(page, p.path);
      const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      fs.writeFileSync(
        `reports/axe/${p.name}-${vp.n}.json`,
        JSON.stringify(
          {
            page: p.name,
            viewport: vp.n,
            tags: TAGS,
            passes: r.passes.length,
            violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target) })),
            needsManualReview: r.incomplete.map((i) => ({ id: i.id, help: i.help, nodes: i.nodes.length })),
          },
          null,
          2,
        ),
      );
      expect(r.violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }
}

test('axe: open dialog and open mobile drawer have no violations', async ({ page }) => {
  await open(page, 'dashboard.html');
  await page.locator('.account').first().getByRole('button', { name: 'Make a payment' }).click();
  let r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator('[data-menu-toggle]').click();
  r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('skip link is the first tab stop, becomes visible and moves focus to main', async ({ page }) => {
  await open(page, 'dashboard.html');
  await page.keyboard.press('Tab');
  const skip = page.locator('a.skip-link');
  await expect(skip).toBeFocused();
  const b = await skip.boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.width).toBeGreaterThan(20);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => document.activeElement.id)).toBe('main');
});

for (const p of PAGES.slice(0, 3)) {
  test(`${p.name}: every tab stop shows a visible focus indicator and no tab trap`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, p.path);
    const seen = new Set();
    const bad = [];
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const cs = getComputedStyle(e);
        const outlined = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
        const shadow = cs.boxShadow !== 'none';
        return {
          id: `${e.tagName}.${e.className}:${(e.textContent || '').trim().slice(0, 25)}`,
          ok: outlined || shadow,
          hidden: !!e.closest('[hidden]') || e.getBoundingClientRect().width === 0,
        };
      });
      if (!info) break;
      if (seen.has(info.id) && seen.size > 5) break;
      seen.add(info.id);
      if (!info.ok) bad.push(info.id);
      if (info.hidden) bad.push(`focused hidden element ${info.id}`);
    }
    expect(seen.size).toBeGreaterThan(8);
    expect(bad).toEqual([]);
  });
}

test('keyboard only: statement tabs, sorting, expanding rows and dialog focus return', async ({ page }) => {
  await open(page, 'statement.html');
  const th = page.locator('#previous-table th[data-col="date"] button');
  await th.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#previous-table th[data-col="date"]')).toHaveAttribute('aria-sort', /ascending|descending/);
  const t = page.locator('#previous-table .txn-toggle').first();
  await t.focus();
  await page.keyboard.press('Enter');
  await expect(t).toHaveAttribute('aria-expanded', 'true');
  await open(page, 'dashboard.html');
  const btn = page.locator('.account').first().getByRole('button', { name: 'Make a payment' });
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#demo-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(btn).toBeFocused();
});

test('touch targets meet WCAG 2.2 target size (≥24×24 CSS px) for visible controls', async ({ page }) => {
  for (const w of [375, 1280]) {
    await page.setViewportSize({ width: w, height: 812 });
    for (const p of ['dashboard.html', 'statement.html']) {
      await open(page, p);
      const small = await page.$$eval('button, input:not([type=hidden]), select, summary, [role=tab]', (els) =>
        els
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && !e.closest('[hidden], .visually-hidden, thead') && (r.width < 24 || r.height < 24);
          })
          .map(
            (e) =>
              `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`,
          ),
      );
      expect(small, `${p} @ ${w}`).toEqual([]);
    }
  }
});

test('respects prefers-reduced-motion and 200% text size without losing content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'dashboard.html');
  const dur = await page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .map((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0)
      .reduce((a, b) => Math.max(a, b), 0),
  );
  expect(dur).toBeLessThan(0.05);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('icon-only controls have accessible names; headings never skip a level', async ({ page }) => {
  await open(page, 'dashboard.html');
  const unnamed = await page.$$eval('button, a[href]', (els) =>
    els
      .filter(
        (e) =>
          !(e.textContent || '').trim() &&
          !e.getAttribute('aria-label') &&
          !e.getAttribute('title') &&
          !e.querySelector('img[alt]:not([alt=""])'),
      )
      .map((e) => e.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
  const levels = await page.$$eval('h1,h2,h3,h4,h5,h6', (hs) => hs.filter((h) => h.offsetParent !== null).map((h) => +h.tagName[1]));
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading order ${levels.join(',')}`).toBeLessThanOrEqual(1);
});
