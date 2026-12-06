// Vitest configuration for the unit and integration suites (jsdom + V8 coverage).
// Browser E2E coverage is measured separately by Playwright (see tests/support/fixtures.js) and is not merged with this report.
// Output: reports/coverage/ (index.html, coverage-final.json, coverage-summary.json, lcov.info)
import { defineConfig } from 'vitest/config';

// Mandatory minimum for every metric. The preferred target (95%) is reported by tools/coverage-report.js.
const MINIMUM = 80;

export default defineConfig({
  // The Vite app uses src/ as its root; tests resolve paths from the repository root instead.
  root: import.meta.dirname,
  test: {
    environment: 'jsdom',
    // JSON results feed the unit/integration test-count badges (tools/lib/metrics.js).
    reporters: ['default', 'json'],
    outputFile: { json: 'reports/unit-results.json' },
    include: ['tests/{unit,integration}/**/*.test.js'],
    setupFiles: ['tests/support/vitest-setup.js'],
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      // Every application script is measured, including files no test imports (they report 0%).
      include: ['src/js/**/*.js'],
      // Browser-only wiring of the engineering workspace (layout, iframe, guided workflow): covered by tests/functional/engineering-demo.spec.js.
      exclude: ['src/js/engineering/engineering.js', 'src/js/engineering/components/banking-preview.js'],
      reportsDirectory: 'reports/coverage',
      reporter: ['text', 'html', 'json', 'json-summary', 'lcov'],
      thresholds: { statements: MINIMUM, branches: MINIMUM, functions: MINIMUM, lines: MINIMUM },
    },
  },
});
