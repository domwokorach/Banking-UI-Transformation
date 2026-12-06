// Responsive layout: overflow, overlap and spacing checks at mobile / tablet / desktop / Full HD / 4K.
const { test, expect } = require('../support/fixtures');
const { PAGES, APP_PAGES, VIEWPORTS, open } = require('../support/helpers');

for (const [vpName, size] of Object.entries(VIEWPORTS)) {
  test.describe(vpName, () => {
    test.use({ viewport: size });

    for (const p of PAGES) {
      test(`${p.name}: no horizontal overflow, nothing wider than the viewport`, async ({ page }) => {
        await open(page, p.path);
        const { doc, wide } = await page.evaluate(() => ({
          doc: document.documentElement.scrollWidth - window.innerWidth,
          wide: [...document.querySelectorAll('body *')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              const cs = getComputedStyle(e);
              return (
                r.width > 0 &&
                cs.position !== 'fixed' &&
                cs.visibility !== 'hidden' &&
                (r.right > window.innerWidth + 1 || r.left < -1) &&
                !e.closest('[hidden]') &&
                !e.closest('.visually-hidden') &&
                !e.closest('thead')
              );
            })
            .slice(0, 8)
            .map((e) => `${e.tagName}.${e.className} right=${Math.round(e.getBoundingClientRect().right)}`),
        }));
        expect(doc, 'document overflow px').toBeLessThanOrEqual(0);
        expect(wide, 'elements outside the viewport').toEqual([]);
      });

      test(`${p.name}: interactive elements do not overlap each other`, async ({ page }) => {
        await open(page, p.path);
        const overlaps = await page.evaluate(() => {
          const els = [...document.querySelectorAll('a[href], button, input, select')].filter((e) => {
            const r = e.getBoundingClientRect();
            const cs = getComputedStyle(e);
            return (
              r.width > 2 &&
              r.height > 2 &&
              cs.visibility !== 'hidden' &&
              !e.closest('[hidden], .visually-hidden, .skip-link, .back-to-top--floating, thead, dialog:not([open])') &&
              !e.classList.contains('skip-link')
            );
          });
          const out = [];
          for (let i = 0; i < els.length; i++)
            for (let j = i + 1; j < els.length; j++) {
              const a = els[i],
                b = els[j];
              if (a.contains(b) || b.contains(a)) continue;
              const r1 = a.getBoundingClientRect(),
                r2 = b.getBoundingClientRect();
              const w = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left);
              const h = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
              if (w > 2 && h > 2)
                out.push(
                  `${a.tagName}.${a.className}("${(a.textContent || '').trim().slice(0, 20)}") x ${b.tagName}.${b.className}("${(b.textContent || '').trim().slice(0, 20)}")`,
                );
            }
          return out.slice(0, 10);
        });
        expect(overlaps).toEqual([]);
      });

      test(`${p.name}: header items do not overlap and the demo badge is visible`, async ({ page }) => {
        await open(page, p.path);
        const items = await page.evaluate(() =>
          [...document.querySelectorAll('.site-header__top .container > *')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            })
            .map((e) => {
              const r = e.getBoundingClientRect();
              return { c: e.className, l: r.left, r: r.right, t: r.top, b: r.bottom };
            }),
        );
        for (let i = 0; i < items.length; i++)
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i],
              b = items[j];
            const overlap = Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
            expect(overlap, `${a.c} overlaps ${b.c}`).toBe(false);
          }
        await expect(page.locator('.demo-badge').first()).toBeVisible();
      });
    }

    test('dashboard and statement share the same content gutter (consistent spacing)', async ({ page }) => {
      const lefts = [];
      for (const p of ['dashboard.html', 'statement.html']) {
        await open(page, p);
        lefts.push(
          await page.evaluate(() => ({
            header: document.querySelector('.site-header__nav .container, .site-header__top .container').getBoundingClientRect().left,
            main: document.querySelector('main .container, main').getBoundingClientRect().left,
            footer: document.querySelector('.site-footer .container').getBoundingClientRect().left,
            pad: parseFloat(getComputedStyle(document.querySelector('main .container') || document.body).paddingLeft),
          })),
        );
      }
      expect(Math.abs(lefts[0].header - lefts[1].header)).toBeLessThanOrEqual(1);
      expect(Math.abs(lefts[0].main - lefts[1].main)).toBeLessThanOrEqual(1);
      expect(Math.abs(lefts[0].footer - lefts[1].footer)).toBeLessThanOrEqual(1);
      if (size.width < 768) expect(lefts[0].pad).toBeGreaterThanOrEqual(12);
    });

    test('content stays centred and capped on very wide screens', async ({ page }) => {
      await open(page, 'dashboard.html');
      const c = await page.locator('main .container').first().boundingBox();
      expect(c.width).toBeLessThanOrEqual(size.width);
      if (size.width >= 1280) {
        expect(c.width).toBeLessThanOrEqual(1000);
        expect(Math.abs(c.x - (size.width - (c.x + c.width)))).toBeLessThanOrEqual(2);
      }
    });
  });
}

test('desktop two-column geometry and mobile single-column order', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, 'dashboard.html');
  const m = await page.locator('.dashboard__main').boundingBox();
  const s = await page.locator('.dashboard__sidebar').boundingBox();
  expect(Math.round(m.width)).toBe(625);
  expect(Math.round(s.width)).toBe(272);
  expect(s.x).toBeGreaterThan(m.x + m.width);
  await page.setViewportSize({ width: 375, height: 812 });
  const m2 = await page.locator('.dashboard__main').boundingBox();
  const s2 = await page.locator('.dashboard__sidebar').boundingBox();
  expect(s2.y).toBeGreaterThanOrEqual(m2.y + m2.height - 1);
});

test('statement tables restack as cards on mobile without clipping text', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, 'statement.html');
  const clipped = await page.$$eval('#previous-table .txn-row *', (els) =>
    els
      .filter((e) => !e.closest('.visually-hidden') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible')
      .map((e) => e.className),
  );
  expect(clipped).toEqual([]);
});

test('zoom to 200% (400% reflow equivalent: 320px wide) keeps content reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 }); // WCAG 1.4.10: 1280px at 400%
  for (const p of APP_PAGES.slice(0, 2)) {
    await open(page, p.path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});
