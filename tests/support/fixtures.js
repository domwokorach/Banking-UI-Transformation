// Drop-in replacement for '@playwright/test'. With E2E_COVERAGE=1 every Chromium page records JS and CSS coverage;
// otherwise it behaves exactly like the stock test object.
const base = require('@playwright/test');
const { CoverageReport } = require('monocart-coverage-reports');
const { enabled, options } = require('./e2e-coverage');

const test = base.test.extend({
  coverage: [
    async ({ page, browserName }, use) => {
      if (!enabled || browserName !== 'chromium') {
        await use();
        return;
      }
      await Promise.all([
        page.coverage.startJSCoverage({ resetOnNavigation: false }),
        page.coverage.startCSSCoverage({ resetOnNavigation: false }),
      ]);
      await use();
      try {
        const [js, css] = await Promise.all([page.coverage.stopJSCoverage(), page.coverage.stopCSSCoverage()]);
        await new CoverageReport(options).add([...js, ...css]);
      } catch (err) {
        // The test closed its own page: nothing to collect.
        if (!/closed/i.test(err.message)) throw err;
      }
    },
    { auto: true },
  ],
});

module.exports = { ...base, test };
