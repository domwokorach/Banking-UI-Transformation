// Meridian Bank logo placement and the mobile hamburger navigation.
const { test, expect } = require('../support/fixtures');
const { APP_PAGES, open } = require('../support/helpers');

const box = async (loc) => await loc.boundingBox();

for (const p of [{ name: 'entry', path: 'entry.html' }, ...APP_PAGES.slice(0, 2)]) {
  test.describe(`${p.name} logo`, () => {
    test('desktop: banner logo sits at the left of the header bar, vertically centred; mobile mark hidden', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await open(page, p.path);
      const logo = page.locator('.brand__banner');
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute('alt', 'Meridian Bank');
      await expect(page.locator('.brand-mobile')).toBeHidden();
      const l = await box(logo);
      const bar = await box(page.locator('.site-header__top'));
      const container = await box(page.locator('.site-header__top .container'));
      expect(l.x).toBeGreaterThanOrEqual(container.x);
      expect(l.x - container.x).toBeLessThan(40); // left-aligned with page content
      expect(Math.abs(l.y + l.height / 2 - (bar.y + bar.height / 2))).toBeLessThan(2);
      expect(l.height).toBeGreaterThanOrEqual(55);
    });

    test('mobile: mark is horizontally centred in the header; banner hidden', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await open(page, p.path);
      const logo = page.locator('.brand-mobile__logo');
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute('alt', 'Meridian Bank');
      await expect(page.locator('.brand__banner')).toBeHidden();
      const l = await box(logo);
      expect(Math.abs(l.x + l.width / 2 - 375 / 2)).toBeLessThan(2);
      const bar = await box(page.locator('.site-header__top'));
      expect(l.y).toBeGreaterThanOrEqual(bar.y);
      expect(l.y + l.height).toBeLessThanOrEqual(bar.y + bar.height + 0.5);
    });

    test('logo links back to the account overview and uses no third-party branding', async ({ page }) => {
      await open(page, p.path);
      const href = await page.locator('a.brand').getAttribute('href');
      expect(href).toBe('dashboard.html');
      const html = await page.content();
      expect(html).not.toMatch(/lloyds|halifax|barclays|hsbc|natwest|santander/i);
    });
  });
}

test.describe('mobile hamburger navigation', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test.beforeEach(async ({ page }) => {
    await open(page, 'dashboard.html');
  });

  test('toggle is at the left of the header, ≥44px, and the menu starts closed', async ({ page }) => {
    const t = page.locator('[data-menu-toggle]');
    await expect(t).toBeVisible();
    const b = await box(t);
    expect(b.x).toBeLessThan(40);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#primary-nav')).toBeHidden();
  });

  test('opens, shows all links, closes via toggle, Escape, overlay and link click', async ({ page }) => {
    const t = page.locator('[data-menu-toggle]');
    const nav = page.locator('#primary-nav');
    await t.click();
    await expect(nav).toBeVisible();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await expect(t).toHaveAttribute('aria-label', 'Close navigation menu');
    await expect(nav.getByRole('link')).toHaveCount(await nav.getByRole('link').count());
    expect(await nav.getByRole('link').count()).toBeGreaterThanOrEqual(4);
    await t.click();
    await expect(nav).toBeHidden();
    await t.click();
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(t).toBeFocused();
    await t.click();
    await page.locator('[data-nav-overlay]').click({ position: { x: 360, y: 700 } });
    await expect(nav).toBeHidden();
    await t.click();
    await nav.getByRole('link', { name: 'Your accounts' }).click();
    await expect(nav).toBeHidden();
  });

  test('traps keyboard focus inside the open drawer', async ({ page }) => {
    await page.locator('[data-menu-toggle]').click();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => !!document.activeElement.closest('#primary-nav, [data-menu-toggle]'));
      expect(inside, `focus escaped the drawer on Tab ${i + 1}`).toBe(true);
    }
  });

  test('resizing to desktop closes the drawer and hides the toggle', async ({ page }) => {
    await page.locator('[data-menu-toggle]').click();
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator('[data-menu-toggle]')).toBeHidden();
    await expect(page.locator('#primary-nav')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('nav-locked'))).toBe(false);
  });
});

test('desktop shows the inline navigation without a hamburger', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'dashboard.html');
  await expect(page.locator('[data-menu-toggle]')).toBeHidden();
  for (const name of ['Your profile', 'Your accounts', 'Your add ons', 'Help & support'])
    await expect(page.locator('#primary-nav').getByText(name)).toBeVisible();
});
