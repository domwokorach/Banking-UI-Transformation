// Engineering workspace controls: Jenkins pipeline buttons and tabs, terminal, banking preview, panels, approval paths.
// Every test asserts an observable outcome (status badge, node state, release decision, DOM text). All simulated.
const { test, expect } = require('../support/fixtures');

const URL = '/?speed=50';
const status = (page) => page.locator('[data-testid=build-status]');
const decision = (page) => page.locator('[data-testid=release-decision]');
const jk = (page, name) => page.getByRole('button', { name, exact: true });

test.describe('jenkins pipeline controls', () => {
  test('pause, resume and cancel change the build status and log', async ({ page }) => {
    await page.goto('/?speed=2');
    await expect(status(page)).toHaveText('Not started');
    await jk(page, 'Run Pipeline').click();
    await expect(status(page)).toHaveText('In progress');
    await jk(page, 'Pause Pipeline').click();
    await expect(status(page)).toHaveText('Paused');
    await expect(page.locator('.jk-log')).toContainText('Pipeline paused');
    await jk(page, 'Resume Pipeline').click();
    await expect(status(page)).toHaveText('In progress');
    await expect(page.locator('.jk-log')).toContainText('Pipeline resumed');
    await jk(page, 'Cancel Build').click();
    await expect(status(page)).toHaveText('ABORTED');
    await expect(page.locator('.jk-log')).toContainText('Aborted by user');
  });

  test('replay starts a new build number while a build is running', async ({ page }) => {
    await page.goto('/?speed=2');
    await jk(page, 'Run Pipeline').click();
    await expect(page.locator('.jk-info')).toContainText('#1');
    await jk(page, 'Replay Pipeline').click();
    await expect(page.locator('.jk-info')).toContainText('#2');
    await expect(status(page)).toHaveText('In progress');
  });

  test('rejecting the production approval fails the build and keeps production undeployed', async ({ page }) => {
    await page.goto(URL);
    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 90_000 });
    await jk(page, 'Reject Deployment').click();
    await expect(status(page)).toHaveText('FAILURE');
    await expect(page.locator('[data-node=approval]')).toHaveAttribute('data-status', 'failed');
    await expect(page.locator('[data-node=prod-deploy]')).toHaveAttribute('data-status', 'pending');
    await expect(page.locator('.jk-log')).toContainText('Rejected by release-manager');
    // A rejected approval cannot be restarted in place: the button is disabled and the engine refuses it.
    await expect(jk(page, 'Restart Failed Stage')).toBeDisabled();
    expect(await page.evaluate(() => window.__workspace.pipeline.restartFailed())).toBe(false);
    await expect(page.locator('.jk-log')).toContainText('Approval was rejected');
  });

  test('minor-risk scenario gives CONDITIONAL GO and an UNSTABLE build after approval', async ({ page }) => {
    await page.goto(URL);
    await page.selectOption('#scenario', 'warning');
    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 90_000 });
    await expect(decision(page)).toHaveText('CONDITIONAL GO');
    await jk(page, 'Approve Deployment').click();
    await expect(status(page)).toHaveText('UNSTABLE', { timeout: 60_000 });
    await expect(page.locator('.jk-log')).toContainText('DEF-118');
  });

  test('blocked approval writes the quality-gate reason to the log', async ({ page }) => {
    await page.goto(URL);
    await jk(page, 'Run Pipeline').click();
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 60_000 });
    await expect(decision(page)).toHaveText('NO-GO');
    // The button is disabled, so drive the engine directly to cover the guard.
    const approved = await page.evaluate(() => window.__workspace.pipeline.approve());
    expect(approved).toBe(false);
    await expect(page.locator('.jk-log')).toContainText('Approval blocked by quality gate');
  });

  test('restart on a non-failed build and approve/reject without a request are no-ops', async ({ page }) => {
    await page.goto(URL);
    const results = await page.evaluate(() => {
      const p = window.__workspace.pipeline;
      return [p.restartFailed(), p.approve(), p.reject(), p.pause(), p.resume(), p.cancel()];
    });
    expect(results.slice(0, 3)).toEqual([false, false, false]);
    await expect(status(page)).toHaveText('Not started');
  });

  test('Pipeline, Changes, Tests and Artifacts tabs show content and are keyboard navigable', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await expect(page.locator('#jk-pane-Changes')).toContainText('No changes yet');
    await page.click('#jk-tab-Changes');
    await expect(page.locator('#jk-pane-Changes')).toBeVisible();
    await page.click('#jk-tab-Tests');
    await expect(page.locator('#jk-pane-Tests')).toContainText('No test results recorded');
    await page.click('#jk-tab-Artifacts');
    await expect(page.locator('#jk-pane-Artifacts')).toContainText('appear after the Archive stage');
    await page.locator('#jk-tab-Artifacts').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#jk-tab-Pipeline')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#jk-tab-Artifacts')).toHaveAttribute('aria-selected', 'true');

    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 90_000 });
    await expect(page.locator('#jk-pane-Changes')).toContainText('fix: resolve dashboard responsive layout defects');
    await expect(page.locator('#jk-pane-Artifacts')).toContainText('dist/dashboard.html');
    await page.click('#jk-tab-Tests');
    await expect(page.locator('#jk-pane-Tests')).toContainText('passed');
    await page.getByRole('button', { name: 'Open full test report' }).click();
    await expect(page.locator('#dtab-coverage')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#dpane-coverage .tc-cards')).toBeVisible();
  });

  test('Refresh re-renders the build status without changing it', async ({ page }) => {
    await page.goto(URL);
    await page.getByRole('button', { name: 'Refresh build status' }).click();
    await page.getByRole('button', { name: 'Refresh Jenkins CI/CD' }).click();
    await expect(status(page)).toHaveText('Not started');
  });

  test('build-failure restart resumes from the failed stage', async ({ page }) => {
    await page.goto(URL);
    await page.evaluate(() => window.__workspace.store.set({ scenario: 'build-failure' }));
    await jk(page, 'Run Pipeline').click();
    await expect(status(page)).toHaveText('FAILURE', { timeout: 30_000 });
    await expect(page.locator('[data-node=build]')).toHaveAttribute('data-status', 'failed');
    await jk(page, 'Restart Failed Stage').click();
    await expect(page.locator('[data-node=build]')).toHaveAttribute('data-status', 'success', { timeout: 30_000 });
    await expect(page.locator('.jk-log')).toContainText('Restarting from stage');
  });
});

test.describe('terminal', () => {
  test('typed commands run, unknown commands are rejected, Clear and Replay all work', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const screen = page.locator('.term__screen');
    await page.fill('#term-input', 'git status');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(screen).toContainText('On branch');
    await expect(page.locator('#term-input')).toHaveValue('');

    await page.fill('#term-input', 'rm -rf /');
    await page.keyboard.press('Enter');
    await expect(screen).toContainText('command not found in this simulation: rm -rf /');

    // Blank submit is ignored.
    await page.fill('#term-input', '   ');
    await page.keyboard.press('Enter');
    await expect(page.locator('#term-input')).toHaveValue('   ');

    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(screen).not.toContainText('On branch');
    await expect(screen).toContainText('Simulated terminal');

    await page.getByRole('button', { name: '↻ Replay all' }).click();
    await expect(screen).toContainText('git status', { timeout: 30_000 });
    await expect(screen).toContainText('npm run build', { timeout: 30_000 });
  });

  test('command chips apply their effects to the shared workspace state', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    for (const cmd of ['git checkout -b fix/dashboard-responsive-layout', 'git add .']) {
      await page.locator('.term__chips .chip', { hasText: cmd }).click();
    }
    await expect(page.locator('.term__screen')).toContainText("Switched to a new branch 'fix/dashboard-responsive-layout'", {
      timeout: 15_000,
    });
    await expect(page.locator('.jk-crumb')).toContainText('fix/dashboard-responsive-layout');
    await page.locator('.term__chips .chip', { hasText: 'git commit' }).click();
    await page.locator('.term__chips .chip', { hasText: 'git push' }).click();
    await expect.poll(() => page.evaluate(() => window.__workspace.store.get().git.pushed), { timeout: 20_000 }).toBe(true);
    await page.getByRole('button', { name: 'Run Pipeline' }).click();
    await expect(page.locator('.jk-info')).toContainText('GitHub push (simulated webhook)', { timeout: 30_000 });
  });

  test('panel refresh clears the terminal', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.locator('.term__chips .chip', { hasText: 'git branch' }).first().click();
    await expect(page.locator('.term__screen')).toContainText('release/2014-demo', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Refresh Developer workspace' }).click();
    await expect(page.locator('.term__screen')).not.toContainText('release/2014-demo');
  });
});

test.describe('banking preview', () => {
  test('address bar accepts allow-listed pages and rejects anything else', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const bar = page.getByLabel('Address bar');
    const frame = page.frameLocator('.bank__frame');
    await expect(frame.locator('.site-header')).toBeVisible();
    await expect(bar).toHaveValue(/dashboard\.html$/);

    await bar.fill('/statement.html');
    await bar.press('Enter');
    await expect(bar).toHaveValue(/statement\.html$/);

    await bar.evaluate((el) => {
      window.__sawInvalid = false;
      new MutationObserver(() => {
        if (el.classList.contains('is-invalid')) window.__sawInvalid = true;
      }).observe(el, { attributes: true, attributeFilter: ['class'] });
    });
    await bar.fill('https://evil.example/phish.html');
    await bar.press('Enter');
    await expect.poll(() => page.evaluate(() => window.__sawInvalid)).toBe(true);
    await expect(bar).toHaveValue(/statement\.html$/);
    await expect(bar).not.toHaveClass(/is-invalid/);

    await page.getByRole('button', { name: 'Back' }).click();
    await expect(bar).toHaveValue(/dashboard\.html$/);
    await page.getByRole('button', { name: 'Forward' }).click();
    await expect(bar).toHaveValue(/statement\.html$/);
    await page.getByRole('button', { name: 'Reload preview' }).click();
    await expect(frame.locator('.site-header')).toBeVisible();
    await page.getByRole('button', { name: 'Refresh Meridian Bank' }).click();
    await expect(frame.locator('.site-header')).toBeVisible();
  });

  test('device buttons resize the preview frame and open-in-new-tab opens the current page', async ({ page, context }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const frameWidth = () => page.locator('.bank__frame').evaluate((f) => parseInt(f.style.width, 10));
    expect(await frameWidth()).toBe(1280);
    for (const [device, w] of [
      ['tablet', 768],
      ['mobile', 375],
      ['desktop', 1280],
    ]) {
      await page.locator(`.bank__toolbar [data-device=${device}]`).click();
      await expect(page.locator(`.bank__toolbar [data-device=${device}]`)).toHaveAttribute('aria-pressed', 'true');
      expect(await frameWidth()).toBe(w);
    }
    const [popup] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Open in new tab' }).click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toMatch(/dashboard\.html$/);
    await popup.close();
  });

  test('defect banner follows the DEF-101 fix and the overlay is removed in the preview', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await expect(page.locator('.bank__defect')).toContainText('DEF-101 open');
    await expect(page.frameLocator('.bank__frame').locator('style#eng-defect-style')).toHaveCount(1);
    await page.evaluate(() => window.__workspace.store.set({ defect: 'fixed' }));
    await expect(page.locator('.bank__defect')).toContainText('DEF-101 resolved');
    await expect(page.frameLocator('.bank__frame').locator('style#eng-defect-style')).toHaveCount(0);
  });
});

test.describe('workspace panels, review and reset', () => {
  test('minimise and expand toggle a panel and its column', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const panel = page.locator('#panel-jenkins');
    const minimise = page.getByRole('button', { name: 'Minimise Jenkins CI/CD' });
    await minimise.click();
    await expect(panel).toHaveAttribute('data-state', 'min');
    await expect(minimise).toHaveAttribute('aria-pressed', 'true');
    await minimise.click();
    await expect(panel).not.toHaveAttribute('data-state', /.+/);
    await expect(minimise).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: 'Expand Jenkins CI/CD' }).click();
    await expect(panel).toHaveAttribute('data-state', 'max');
    await expect(page.locator('#workspace')).toHaveAttribute('data-focus', 'jenkins');
    await page.getByRole('button', { name: 'Expand Jenkins CI/CD' }).click();
    await expect(page.locator('#workspace')).not.toHaveAttribute('data-focus', /.+/);
  });

  test('column gutters resize with the keyboard and the pointer, within limits', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    const width = () => page.locator('#panel-bank').evaluate((el) => el.getBoundingClientRect().width);
    const gutter = page.locator('.gutter[data-g="0"]');
    const w0 = await width();
    await gutter.focus();
    await page.keyboard.press('ArrowRight');
    expect(await width()).toBeGreaterThan(w0);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    expect(await width()).toBeLessThan(w0);
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
    expect(await width()).toBeGreaterThan(100); // clamped at the minimum share
    const box = await gutter.boundingBox();
    const before = await width();
    await page.mouse.move(box.x + box.width / 2, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 160, box.y + 200, { steps: 4 });
    await page.mouse.up();
    expect(await width()).toBeGreaterThan(before);
  });

  test('code review can request changes, approve, and switch diff views', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.click('#dtab-review');
    const pane = page.locator('#dpane-review');
    await expect(pane.locator('.pill')).toHaveText('Review required');
    await pane.getByRole('button', { name: 'Before / After' }).click();
    await expect(pane.locator('.cr-split').first()).toBeVisible();
    await pane.getByRole('button', { name: 'Unified' }).click();
    await expect(pane.locator('pre.cr-diff').first()).toBeVisible();
    await pane.getByRole('button', { name: 'Request changes' }).click();
    await expect(pane.locator('.pill')).toHaveText('Changes requested');
    await pane.getByRole('button', { name: 'Approve pull request' }).click();
    await expect(pane.locator('.pill')).toHaveText('Approved');
    await expect(pane.locator('.resolved').first()).toContainText('Resolved');
  });

  test('test coverage tab runs the simulated suite and reflects the failing scenario', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.click('#dtab-coverage');
    const pane = page.locator('#dpane-coverage');
    await expect(pane).toContainText('No test run recorded yet');
    await pane.getByRole('button', { name: '▶ Run simulated test suite' }).click();
    await expect(pane.locator('.tc-cards')).toContainText('Passed');
    await expect(pane.locator('.tc-cov .cv')).toHaveCount(4);
    await expect(pane.locator('.suite.bad')).toHaveCount(0);

    await page.selectOption('#scenario', 'failure');
    await expect(pane.locator('.suite.bad').first()).toBeVisible();
    await expect(pane.locator('.card.bad')).toBeVisible();

    await page.selectOption('#scenario', 'warning');
    await expect(pane.locator('.suite.warn').first()).toBeVisible();
  });

  test('reset restores the idle workspace after a finished guided run', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(URL);
    await page.click('#wf-auto');
    await expect(status(page)).toHaveText('Awaiting approval', { timeout: 90_000 });
    await page.click('#dtab-review');
    await page.click('#wf-reset');
    await expect(status(page)).toHaveText('Not started');
    await expect(page.locator('#wf-label')).toHaveText('Step 0 of 19');
    await expect(page.locator('#dtab-terminal')).toHaveAttribute('aria-selected', 'true');
    await expect(decision(page)).toHaveText('NO-GO');
    await page.getByRole('button', { name: 'Reset Demo' }).click();
    await expect(status(page)).toHaveText('Not started');
  });

  test('stopping the guided demo and stepping manually', async ({ page }) => {
    await page.goto('/?speed=1');
    await page.click('#wf-auto');
    await expect(page.locator('#wf-auto')).toHaveText('■ Stop guided demo');
    await page.click('#wf-auto');
    await expect(page.locator('#wf-title')).toContainText('Guided demo stopped');
    await expect(page.locator('#wf-auto')).toHaveText('▶ Run guided demo');
    await page.click('#wf-toggle');
    await expect(page.locator('#wf-list')).toBeVisible();
    await expect(page.locator('#wf-list li')).toHaveCount(19);
    await page.click('#wf-toggle');
    await expect(page.locator('#wf-list')).toBeHidden();
  });

  test('mobile: hamburger menu and Escape, and panel tabs', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(URL);
    await page.click('#burger');
    await expect(page.locator('#burger')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#burger')).toHaveAttribute('aria-label', 'Close workspace menu');
    await page.keyboard.press('Escape');
    await expect(page.locator('#burger')).toHaveAttribute('aria-expanded', 'false');
    await page.click('#mtabs [data-tab=jenkins]');
    await expect(page.locator('#mtabs [data-tab=jenkins]')).toHaveAttribute('aria-selected', 'true');
    await jk(page, 'Run Pipeline').click();
    await expect(status(page)).not.toHaveText('Not started');
  });
});
