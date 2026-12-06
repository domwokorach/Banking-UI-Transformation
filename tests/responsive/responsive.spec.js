const { test, expect } = require('../support/fixtures');

const WIDTHS = [320, 360, 375, 390, 414, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1600, 1920, 2560];
const PAGES = ['index.html', 'dashboard.html', 'statement.html'];

for (const pageName of PAGES) {
  for (const width of WIDTHS) {
    test(`${pageName} has no horizontal overflow or console errors at ${width}px`, async ({ page }) => {
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pageName);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}

test('desktop dashboard uses the two-column reference geometry', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('dashboard.html');
  await page.locator('.account').first().waitFor();
  const main = await page.locator('.dashboard__main').boundingBox();
  const side = await page.locator('.dashboard__sidebar').boundingBox();
  expect(Math.round(main.width)).toBe(625);
  expect(Math.round(side.width)).toBe(272);
  expect(side.x).toBeGreaterThan(main.x + main.width);
});

test('mobile dashboard is single column with sidebar below accounts and a collapsible menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('dashboard.html');
  await page.locator('.account').first().waitFor();
  const main = await page.locator('.dashboard__main').boundingBox();
  const side = await page.locator('.dashboard__sidebar').boundingBox();
  expect(side.y).toBeGreaterThan(main.y + main.height - 1);
  const nav = page.locator('#primary-nav');
  await expect(nav).toBeHidden();
  await page.locator('[data-menu-toggle]').click();
  await expect(nav).toBeVisible();
});

test('interactive targets are at least 44px tall on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('dashboard.html');
  await page.locator('.account').first().waitFor();
  const small = await page.$$eval('.account__action, .account__more-btn, .sidebar-card__toggle, .btn:not(.btn--small)', (els) =>
    els
      .filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5)
      .map((e) => `${e.className}: ${e.textContent.trim()} ${e.getBoundingClientRect().height}`),
  );
  expect(small).toEqual([]);
});
