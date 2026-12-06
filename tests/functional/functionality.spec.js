const { test, expect } = require('../support/fixtures');

test.describe('entry', () => {
  test('demo access button goes straight to the dashboard and no credentials are requested @cross', async ({ page }) => {
    await page.goto('entry.html');
    await expect(page.locator('input[type="password"], input[type="text"], input[name*="user" i]')).toHaveCount(0);
    await expect(page.locator('.demo-badge').first()).toBeVisible();
    await page.getByRole('link', { name: /Enter the demonstration/ }).click();
    await expect(page).toHaveURL(/dashboard\.html$/);
  });
  test('accordions expand and collapse', async ({ page }) => {
    await page.goto('entry.html');
    const trigger = page.getByRole('button', { name: 'Need some help?' });
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#help-panel')).toBeVisible();
    await trigger.click();
    await expect(page.locator('#help-panel')).toBeHidden();
  });
});

test.describe('dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('dashboard.html');
    await page.locator('.account').first().waitFor();
  });

  test('renders three accounts, four sidebar cards and a persistent demo label @cross', async ({ page }) => {
    await expect(page.locator('.account')).toHaveCount(3);
    await expect(page.locator('.sidebar-card')).toHaveCount(4);
    await expect(page.locator('.demo-badge')).toBeVisible();
    await expect(page.locator('.account__balance').first()).toContainText('£830.00');
    await expect(page.locator('.products__col')).toHaveCount(4);
    await expect(page.locator('.footer-col')).toHaveCount(4);
  });
  test('banner can be dismissed and stays dismissed this session', async ({ page }) => {
    await page.getByRole('button', { name: 'No thanks' }).click();
    await expect(page.locator('.banner')).toHaveCount(0);
    await page.reload();
    await page.locator('.account').first().waitFor();
    await expect(page.locator('.banner')).toHaveCount(0);
  });
  test('show more and sidebar disclosures toggle', async ({ page }) => {
    const more = page.locator('.account').first().locator('.account__more-btn');
    await more.click();
    await expect(page.locator('#more-classic')).toBeVisible();
    await more.click();
    await expect(page.locator('#more-classic')).toBeHidden();
    const card = page.locator('.sidebar-card').first().locator('button');
    await card.click();
    await expect(page.locator('#sc-offers-extra')).toBeVisible();
  });
  test('explore dropdown and search work', async ({ page }) => {
    const explore = page.locator('.header-tool--explore');
    await explore.click();
    await expect(page.locator('#explore-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#explore-menu')).toBeHidden();
    await page.getByRole('button', { name: /Search the demonstration/ }).click();
    await page.locator('#demo-search').fill('statement');
    await expect(page.locator('[data-search-results] a')).toHaveCount(3);
  });
  test('simulated transfer updates balances and rejects overdrawn amounts', async ({ page }) => {
    await page.locator('.account').first().getByRole('button', { name: 'Make a transfer' }).click();
    const dialog = page.locator('#demo-dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Amount (£)').fill('5000');
    await dialog.getByRole('button', { name: /Confirm/ }).click();
    await expect(dialog.getByRole('alert')).toContainText('more than');
    await dialog.getByLabel('Amount (£)').fill('100');
    await dialog.getByRole('button', { name: /Confirm/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.account__balance').first()).toContainText('£730.00');
    await expect(page.locator('.account__balance').nth(1)).toContainText('£2,231.15');
  });
  test('exit demonstration returns to the entry screen', async ({ page }) => {
    await page.getByRole('link', { name: 'Exit demonstration' }).click();
    await expect(page).toHaveURL(/entry\.html$/);
  });
  test('links to unbuilt pages explain themselves rather than breaking', async ({ page }) => {
    await page.locator('.site-footer').getByRole('link', { name: 'FAQs' }).click();
    await expect(page.locator('.toast')).toContainText('Demonstration only');
  });
});

test.describe('statement', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('statement.html');
    await page.locator('#previous-table tbody tr').first().waitFor();
  });
  const rows = (page) => page.locator('#previous-table .txn-row');

  test('shows upcoming and previous transactions with pagination @cross', async ({ page }) => {
    await expect(page.locator('#upcoming-table .txn-row')).toHaveCount(3);
    await expect(rows(page)).toHaveCount(12);
    await expect(page.locator('.pager__status')).toHaveText('Page 1 of 4');
    await page.getByRole('button', { name: /Older/ }).click();
    await expect(page.locator('.pager__status')).toHaveText('Page 2 of 4');
    await expect(page.getByRole('button', { name: /Newer/ })).toBeEnabled();
    await page.getByRole('button', { name: /Older/ }).click();
    await page.getByRole('button', { name: /Older/ }).click();
    await expect(page.getByRole('button', { name: /Older/ })).toBeDisabled();
    await expect(rows(page)).toHaveCount(4);
  });
  test('text search and type filter combine', async ({ page }) => {
    await page.getByLabel('Search transactions', { exact: true }).fill('razorfin');
    await page.locator('#filter-form').getByRole('button', { name: 'Search' }).click();
    const n = await rows(page).count();
    expect(n).toBeGreaterThan(0);
    for (const t of await rows(page).locator('[data-col="description"]').allTextContents()) expect(t.toLowerCase()).toContain('razorfin');
    await page.getByLabel('Type').selectOption('DD');
    await page.locator('#filter-form').getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('#previous-table .txn-empty')).toBeVisible();
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(rows(page)).toHaveCount(12);
  });
  test('date range filters rows', async ({ page }) => {
    await page.getByLabel('From').fill('2026-11-25');
    await page.getByLabel('To', { exact: true }).fill('2026-11-30');
    await page.locator('#filter-form').getByRole('button', { name: 'Search' }).click();
    const dates = await rows(page).locator('[data-col="date"]').allTextContents();
    expect(dates.length).toBeGreaterThan(0);
    for (const d of dates) expect(d).toMatch(/Nov 26/);
  });
  test('sorting by money out toggles aria-sort and orders values', async ({ page }) => {
    const th = page.locator('#previous-table th[data-col="out"]');
    await th.getByRole('button').click();
    await expect(th).toHaveAttribute('aria-sort', 'ascending');
    await th.getByRole('button').click();
    await expect(th).toHaveAttribute('aria-sort', 'descending');
    const vals = (await rows(page).locator('[data-col="out"]').allTextContents()).map((t) => parseFloat(t.replace(/[£,]/g, '')) || 0);
    expect([...vals].sort((a, b) => b - a)).toEqual(vals);
  });
  test('transaction details expand', async ({ page }) => {
    const btn = rows(page).first().getByRole('button');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#previous-table .txn-detail').first()).toBeVisible();
  });
  test('tabs switch with keyboard', async ({ page }) => {
    await page.getByRole('tab', { name: 'Statement' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /Direct debits/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#panel-dd')).toBeVisible();
    await expect(page.locator('#panel-statement')).toBeHidden();
  });
  test('other accounts have their own statements', async ({ page }) => {
    await page.goto('statement.html?account=platinum');
    await expect(page.locator('.account__name')).toHaveText('Platinum credit card');
    await expect(page.locator('#previous-table .txn-row').first()).toContainText('£831.15');
  });
});
