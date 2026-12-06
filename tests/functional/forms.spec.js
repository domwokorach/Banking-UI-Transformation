// Form behaviour: simulated payment/transfer dialog and statement filters.
const { test, expect } = require('../support/fixtures');
const { open } = require('../support/helpers');

test.describe('payment / transfer dialog', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'dashboard.html');
  });
  const start = async (page, name, idx = 0) => {
    await page.locator('.account').nth(idx).getByRole('button', { name }).click();
    const d = page.locator('#demo-dialog');
    await expect(d).toBeVisible();
    return d;
  };

  test('states it is a demonstration and moves focus into the dialog', async ({ page }) => {
    const d = await start(page, 'Make a payment');
    await expect(d).toContainText('No real money moves');
    await expect(d.getByLabel('Amount (£)')).toBeFocused();
  });

  for (const [label, value, msg] of [
    ['empty', '', 'greater than'],
    ['zero', '0', 'greater than'],
    ['negative', '-5', 'greater than'],
    ['over limit', '99999', 'more than'],
  ]) {
    test(`rejects ${label} amount and leaves balances untouched`, async ({ page }) => {
      const d = await start(page, 'Make a payment');
      await d.getByLabel('Amount (£)').fill(value);
      await d.getByRole('button', { name: /Confirm/ }).click();
      await expect(d.getByRole('alert')).toContainText(msg);
      await expect(d).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.account__balance').first()).toContainText('£830.00');
    });
  }

  test('valid payment reduces balance and is listed on the statement', async ({ page }) => {
    const d = await start(page, 'Make a payment');
    await d.getByLabel('Amount (£)').fill('30.50');
    await d.getByRole('button', { name: /Confirm/ }).click();
    await expect(page.locator('.account__balance').first()).toContainText('£799.50');
    await page.locator('.account').first().getByRole('link', { name: 'View statement' }).click();
    await expect(page.locator('#previous-table .txn-row').first()).toContainText('£30.50');
  });

  test('Cancel and Escape close without changes; Exit demonstration clears simulated state', async ({ page }) => {
    let d = await start(page, 'Make a transfer');
    await d.getByRole('button', { name: 'Cancel' }).click();
    await expect(d).toBeHidden();
    d = await start(page, 'Make a transfer');
    await page.keyboard.press('Escape');
    await expect(d).toBeHidden();
    d = await start(page, 'Make a transfer');
    await d.getByLabel('Amount (£)').fill('10');
    await d.getByRole('button', { name: /Confirm/ }).click();
    await expect(page.locator('.account__balance').first()).toContainText('£820.00');
    await page.getByRole('link', { name: 'Exit demonstration' }).click();
    await page.goto('dashboard.html');
    await page.locator('.account').first().waitFor();
    await expect(page.locator('.account__balance').first()).toContainText('£830.00');
  });

  test('credit card "Pay" opens a payment dialog', async ({ page }) => {
    const d = await start(page, 'Pay credit card', 2);
    await expect(d.locator('h2')).toHaveText('Pay credit card');
  });

  test('amount input has a programmatic label and describedby error', async ({ page }) => {
    const d = await start(page, 'Make a payment');
    await expect(d.locator('#demo-amount')).toHaveAttribute('aria-describedby', 'demo-error');
    await expect(d.getByLabel('Pay to')).toBeVisible();
  });
});

test.describe('statement filters', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'statement.html');
  });
  test('invalid/inverted date range yields an empty-state message, not an error', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.getByLabel('From').fill('2030-01-01');
    await page.getByLabel('To', { exact: true }).fill('2029-01-01');
    await page.locator('#filter-form').getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('#previous-table .txn-empty')).toBeVisible();
    expect(errors).toEqual([]);
  });
  test('script-like search text is treated as plain text', async ({ page }) => {
    await page.getByLabel('Search transactions', { exact: true }).fill('<script>window.__x=1</script>');
    await page.locator('#filter-form').getByRole('button', { name: 'Search' }).click();
    expect(await page.evaluate(() => window.__x)).toBeUndefined();
    await expect(page.locator('#previous-table .txn-empty')).toBeVisible();
  });
  test('every form control has an accessible name', async ({ page }) => {
    const unnamed = await page.$$eval('input:not([type=hidden]), select, textarea', (els) =>
      els
        .filter((e) => !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby'))
        .map((e) => e.outerHTML.slice(0, 80)),
    );
    expect(unnamed).toEqual([]);
  });
});
