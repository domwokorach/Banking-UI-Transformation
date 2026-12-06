// Menus, buttons and in-page navigation across the three pages.
const { test, expect } = require('../support/fixtures');
const { open } = require('../support/helpers');

test('entry → dashboard → statement → dashboard → exit round trip', async ({ page }) => {
  await open(page, 'index.html');
  await page.getByRole('link', { name: /Enter the demonstration/ }).click();
  await expect(page).toHaveURL(/dashboard\.html$/);
  await page.locator('.account').first().getByRole('link', { name: 'View statement' }).click();
  await expect(page).toHaveURL(/statement\.html\?account=classic/);
  await expect(page.locator('h1')).toBeVisible();
  const isMobile = (page.viewportSize()?.width ?? 1280) < 768;
  if (isMobile) await page.locator('[data-menu-toggle]').click();
  await page.locator('#primary-nav').getByRole('link', { name: 'Your accounts' }).click();
  await expect(page).toHaveURL(/dashboard\.html$/);
  if (isMobile) await page.locator('[data-menu-toggle]').click();
  await page.getByRole('link', { name: 'Exit demonstration' }).click();
  await expect(page).toHaveURL(/index\.html$/);
});

test('each account links to its own statement', async ({ page }) => {
  await open(page, 'dashboard.html');
  const hrefs = await page.locator('.account a[href^="statement.html"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const id of ['classic', 'esaver', 'platinum']) expect(hrefs.some((h) => h.includes(`account=${id}`))).toBe(true);
});

test('explore dropdown opens, closes on outside click and Escape', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) < 480, 'Explore control is removed on phones (covered by the centred logo)');
  await open(page, 'dashboard.html');
  const toggle = page.locator('.header-tool--explore');
  const menu = page.locator('#explore-menu');
  await toggle.click();
  await expect(menu).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.locator('main').click({ position: { x: 5, y: 5 }, force: true });
  await expect(menu).toBeHidden();
  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('search finds pages, and reports no match for nonsense', async ({ page }) => {
  await open(page, 'dashboard.html');
  await page.getByRole('button', { name: /Search the demonstration/ }).click();
  await page.locator('#demo-search').fill('esaver');
  await expect(page.locator('[data-search-results] a')).toHaveCount(1);
  await page.locator('[data-search-results] a').click();
  await expect(page).toHaveURL(/account=esaver/);
  await open(page, 'dashboard.html');
  await page.getByRole('button', { name: /Search the demonstration/ }).click();
  await page.locator('#demo-search').fill('zzzzqq');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-search-results]')).toContainText('No demonstration pages match');
});

test('search HTML-escapes input (no injection through the query)', async ({ page }) => {
  await open(page, 'dashboard.html');
  await page.getByRole('button', { name: /Search the demonstration/ }).click();
  await page.locator('#demo-search').fill('<img src=x onerror=window.__xss=1>');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('floating back-to-top appears after scrolling and returns to top', async ({ page }) => {
  await open(page, 'dashboard.html');
  const btn = page.locator('.back-to-top--floating');
  await expect(btn).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(btn).toBeVisible();
  await btn.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('footer columns are accordions on mobile and static lists on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, 'dashboard.html');
  const t = page.locator('[data-footer-toggle]').first();
  const list = page.locator('#footer-list-0');
  await expect(list).toBeHidden();
  await t.click();
  await expect(list).toBeVisible();
  await expect(t).toHaveAttribute('aria-expanded', 'true');
  await t.click();
  await expect(list).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(list).toBeVisible();
  await expect(t).toBeDisabled();
});

test('every sidebar card, show-more and banner button is operable', async ({ page }) => {
  await open(page, 'dashboard.html');
  await page.getByRole('button', { name: 'Apply now' }).click();
  await expect(page.locator('.toast')).toContainText('Demo only');
  const cards = page.locator('.sidebar-card');
  for (let i = 0; i < (await cards.count()); i++) {
    const b = cards.nth(i).locator('button');
    await b.click();
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await b.click();
    await expect(b).toHaveAttribute('aria-expanded', 'false');
  }
});

test('unknown account id falls back gracefully', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('statement.html?account=nope');
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
  await expect(page.locator('h1')).toBeVisible();
});
