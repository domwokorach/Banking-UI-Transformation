// SIMULATED test results. Shapes mirror the real suites in tests/ but the numbers are illustrative.
// Scenario: 'happy' (all green), 'warning' (minor risk), 'failure' (e2e failures → NO-GO).
export const SIMULATED = true;

const suite = (id, name, tool, total, extra = {}) => ({
  id,
  name,
  tool,
  total,
  failed: 0,
  skipped: 0,
  warn: 0,
  durationMs: 1000,
  failures: [],
  ...extra,
});

export function buildResults(scenario) {
  const s = [
    suite('unit', 'Unit tests', 'Vitest', 48, { durationMs: 2140 }),
    suite('integration', 'Integration tests', 'Vitest + jsdom', 16, { durationMs: 3310 }),
    suite('e2e', 'End-to-end tests', 'Playwright', 42, { durationMs: 48200 }),
    suite('regression', 'Regression tests', 'Playwright', 30, { durationMs: 21400 }),
    suite('functional', 'Functional tests', 'Playwright', 34, { durationMs: 17800 }),
    suite('a11y', 'Accessibility tests', 'axe-core', 12, { durationMs: 9100 }),
    suite('browser', 'Cross-browser tests', 'Chromium / Firefox / WebKit', 36, { durationMs: 61000, skipped: 2 }),
    suite('responsive', 'Responsive UI tests', 'Playwright (320–1920px)', 21, { durationMs: 19800 }),
    suite('uat', 'User acceptance tests', 'Playwright scenarios', 21, { durationMs: 33600 }),
  ];
  const by = Object.fromEntries(s.map((x) => [x.id, x]));
  if (scenario === 'failure') {
    by.e2e.failed = 2;
    by.e2e.failures = [
      {
        title: 'dashboard › navigation toggle opens menu at 375px',
        file: 'tests/functional/logo-and-menu.spec.js:41',
        message: 'Expected: aria-expanded="true"\nReceived: aria-expanded="false"',
      },
      {
        title: 'responsive › header does not overflow at 320px',
        file: 'tests/responsive/layout.spec.js:88',
        message: 'Expected scrollWidth (402) <= clientWidth (320)',
      },
    ];
    by.uat.failed = 1;
    by.uat.failures = [
      {
        title: 'UAT-07 customer opens menu on a phone',
        file: 'tests/functional/navigation.spec.js:57',
        message: 'Timeout 5000ms waiting for #primary-nav to be visible',
      },
    ];
  }
  if (scenario === 'warning') {
    by.a11y.warn = 1;
    by.a11y.failures = [
      {
        title: 'color-contrast: demo badge text 4.3:1 (minor)',
        file: 'tests/accessibility/accessibility.spec.js:29',
        message: 'Needs 4.5:1. Logged as DEF-118 (low severity).',
        warning: true,
      },
    ];
  }
  return s;
}

export const totals = (suites) =>
  suites.reduce(
    (t, x) => {
      t.total += x.total;
      t.failed += x.failed;
      t.skipped += x.skipped;
      t.passed += x.total - x.failed - x.skipped;
      t.duration += x.durationMs;
      return t;
    },
    { total: 0, passed: 0, failed: 0, skipped: 0, duration: 0 },
  );

export function buildCoverage(scenario) {
  const base = { statements: 94.2, branches: 88.6, functions: 96.1, lines: 94.8 };
  if (scenario === 'warning') base.branches = 78.4;
  if (scenario === 'failure') {
    base.statements = 91.0;
    base.branches = 84.2;
  }
  return {
    ...base,
    files: [
      { file: 'src/js/components/chrome.js', statements: 96.4, branches: 90.0, functions: 100, lines: 97.1 },
      {
        file: 'src/js/components/navigation.js',
        statements: scenario === 'warning' ? 74.0 : 93.5,
        branches: scenario === 'warning' ? 66.7 : 87.5,
        functions: 100,
        lines: 94.0,
      },
      { file: 'src/js/pages/dashboard.js', statements: 92.3, branches: 85.0, functions: 91.7, lines: 93.0 },
      { file: 'src/js/pages/statement.js', statements: 95.1, branches: 89.2, functions: 96.0, lines: 95.5 },
      { file: 'src/js/utils/demo.js', statements: 97.0, branches: 92.1, functions: 100, lines: 97.4 },
    ],
  };
}
export const COVERAGE_THRESHOLD = 80;
