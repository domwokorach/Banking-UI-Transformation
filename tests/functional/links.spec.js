// Broken-link detection: internal links resolve, anchors exist, placeholders are intercepted, nothing points off-site.
const { test, expect } = require('../support/fixtures');
const { PAGES, open } = require('../support/helpers');

for (const p of PAGES) {
  test(`${p.name}: links are valid`, async ({ page, request }) => {
    await open(page, p.path);
    const links = await page.$$eval('a', (as) =>
      as.map((a) => ({
        href: a.getAttribute('href'),
        demo: a.hasAttribute('data-demo'),
        text: (a.textContent || a.getAttribute('aria-label') || '').trim(),
      })),
    );
    const problems = [];
    for (const l of links) {
      if (!l.href) {
        problems.push(`no href: "${l.text}"`);
        continue;
      }
      if (/^(https?:)?\/\//.test(l.href) || /^(mailto|tel):/.test(l.href)) {
        problems.push(`external/contact link: ${l.href}`);
        continue;
      }
      if (l.href === '#') {
        if (!l.demo) problems.push(`"#" link without data-demo: "${l.text}"`);
        continue;
      }
      if (l.href.startsWith('#')) {
        if (!(await page.locator(`[id="${l.href.slice(1)}"]`).count())) problems.push(`missing anchor target ${l.href}`);
        continue;
      }
      const res = await request.get(l.href);
      if (res.status() !== 200) problems.push(`${res.status()} ${l.href}`);
    }
    expect(problems).toEqual([]);
  });
}

test('placeholder links show a "Demonstration only" notice instead of navigating', async ({ page }) => {
  await open(page, 'dashboard.html');
  const url = page.url();
  const links = page.locator('a[data-demo]:visible');
  const n = await links.count();
  expect(n).toBeGreaterThan(5);
  await links.first().click();
  await expect(page.locator('.toast')).toContainText('Demonstration only');
  expect(page.url()).toBe(url);
});

test('every data/*.json file referenced by the app is valid JSON', async ({ request }) => {
  for (const f of ['accounts', 'transactions', 'notifications']) {
    const res = await request.get(`data/${f}.json`);
    expect(res.status()).toBe(200);
    await expect(res.json()).resolves.toBeTruthy();
  }
});
