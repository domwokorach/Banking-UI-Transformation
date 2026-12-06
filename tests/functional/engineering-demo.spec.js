// Engineering workspace (engineering-demo.html): three-column layout, guided workflow, release gates. All simulated.
const { test, expect } = require('../support/fixtures');

const URL = '/engineering-demo.html?speed=25';
const status = (page) => page.locator('[data-testid=build-status]');

test.describe('engineering workspace', () => {
  test('shows the three panels, the disclaimer, and the original banking app in an iframe', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const boxes = await Promise.all(['#panel-bank', '#panel-dev', '#panel-jenkins'].map((s) => page.locator(s).boundingBox()));
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[1].x).toBeLessThan(boxes[2].x);
    expect(boxes[0].width / boxes[1].width).toBeGreaterThan(1.3);
    await expect(page.locator('.disclaimer')).toContainText('Meridian Bank is a fictional brand');
    await expect(page.frameLocator('.bank__frame').locator('.site-header')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('guided demo pauses at the approval gate until approved, then deploys', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 90_000 });
    await expect(page.locator('[data-node=prod-deploy]')).toHaveAttribute('data-status', 'pending');
    await expect(page.locator('[data-testid=release-decision]')).toHaveText('GO');
    await page.getByRole('button', { name: 'Approve Deployment', exact: true }).click();
    await expect(status(page)).toHaveText('SUCCESS', { timeout: 60_000 });
    await expect(page.locator('[data-node=end]')).toHaveAttribute('data-status', 'success');
  });

  test('failing tests produce NO-GO and prevent production deployment', async ({ page }) => {
    await page.goto(URL);
    await page.selectOption('#scenario', 'failure');
    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('FAILURE', { timeout: 90_000 });
    await expect(page.locator('[data-node=uat]')).toHaveAttribute('data-status', 'failed');
    await expect(page.locator('[data-node=prod-deploy]')).toHaveAttribute('data-status', 'pending');
    await expect(page.locator('[data-testid=release-decision]')).toHaveText('NO-GO');
    await page.getByRole('button', { name: 'Restart Failed Stage', exact: true }).click();
    await expect(page.locator('[data-node=uat]')).toHaveAttribute('data-status', 'success', { timeout: 30_000 });
  });

  test('standalone run cannot be approved while quality gates fail', async ({ page }) => {
    await page.goto(URL);
    await page.getByRole('button', { name: 'Run Pipeline' }).click();
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Approve Deployment', exact: true })).toBeDisabled();
    await expect(page.locator('.jk-gatenote')).toContainText('blocked');
  });

  for (const [w, h] of [
    [1000, 900],
    [375, 800],
    [320, 700],
  ]) {
    test(`no horizontal page scroll at ${w}px and all panels reachable`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(URL);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (w < 700) {
        for (const tab of ['dev', 'jenkins', 'bank']) {
          await page.click(`#mtabs [data-tab=${tab}]`);
          await expect(page.locator(`#panel-${tab}`)).toBeVisible();
        }
        await page.click('#burger');
        await expect(page.locator('#wf-auto')).toBeVisible();
      }
    });
  }

  test('devtools tabs are keyboard navigable', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.locator('#dtab-terminal').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#dtab-console')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#dpane-console')).toContainText('TypeError');
  });
});
