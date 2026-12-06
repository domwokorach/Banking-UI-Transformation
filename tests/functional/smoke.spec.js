// Every page loads cleanly: no console errors, failed requests, broken images or off-origin traffic.
const { test, expect } = require('../support/fixtures');
const { PAGES, watch, open } = require('../support/helpers');

for (const p of PAGES) {
  test.describe(p.name, () => {
    test('loads without JS errors, failed requests or external calls', async ({ page }) => {
      const log = watch(page);
      await open(page, p.path);
      expect(log.errors, 'console/page errors').toEqual([]);
      expect(log.failed, 'failed or 4xx/5xx requests').toEqual([]);
      expect(log.external, 'requests leaving localhost').toEqual([]);
    });

    test('has title, lang, single h1, main landmark and skip link', async ({ page }) => {
      await open(page, p.path);
      await expect(page).toHaveTitle(/Meridian Bank/);
      await expect(page.locator('html')).toHaveAttribute('lang', /en/);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main#main')).toHaveCount(1);
      await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
    });

    test('all images are loaded and have alt text', async ({ page }) => {
      await open(page, p.path);
      const bad = await page.$$eval('img', (imgs) =>
        imgs.filter((i) => !i.complete || i.naturalWidth === 0 || i.getAttribute('alt') === null).map((i) => i.currentSrc || i.src),
      );
      expect(bad).toEqual([]);
    });

    test('every SVG sprite reference resolves to a symbol', async ({ page }) => {
      await open(page, p.path);
      const hrefs = await page.$$eval('svg use', (us) => [...new Set(us.map((u) => u.getAttribute('href')))]);
      const sprite = await (await page.request.get('assets/icons/sprite.svg')).text();
      const missing = hrefs.filter((h) => !sprite.includes(`id="${h.split('#')[1]}"`));
      expect(missing).toEqual([]);
    });
  });
}
