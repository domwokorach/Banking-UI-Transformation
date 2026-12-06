// Testing dashboard + coverage. All numbers are SIMULATED (see data/demo-test-results.js).
import { h, clear } from '../dom.js';
import { buildResults, totals, buildCoverage, COVERAGE_THRESHOLD } from '../data/demo-test-results.js';
import { testsRan } from '../release-gates.js';

export function createTestCoverage({ store }) {
  const root = h('div', { class: 'tc' });
  const pct = (v) => h('span', { class: `pct ${v >= COVERAGE_THRESHOLD ? 'ok' : 'warn'}` }, `${v.toFixed(1)}%`);
  function render(s) {
    clear(root);
    root.append(
      h(
        'p',
        { class: 'dt-note' },
        h('strong', {}, 'SIMULATED results.'),
        ' Shapes mirror the real Playwright and Vitest suites in tests/; run `npm run test:e2e` and `npm run test:coverage` for real figures.',
      ),
    );
    if (!testsRan(s) && !s.checks.coverage) {
      root.append(
        h('p', { class: 'dt-note' }, 'No test run recorded yet.'),
        h(
          'button',
          {
            type: 'button',
            class: 'chip chip--ok',
            onClick: () =>
              store.set((x) => ({ checks: { ...x.checks, unit: true, test: true, e2e: x.scenario !== 'failure', coverage: true } })),
          },
          '▶ Run simulated test suite',
        ),
      );
      return;
    }
    const suites = buildResults(s.scenario);
    const t = totals(suites);
    const cov = buildCoverage(s.scenario);
    root.append(
      h(
        'div',
        { class: 'tc-cards' },
        ...[
          ['Passed', t.passed, 'ok'],
          ['Failed', t.failed, t.failed ? 'bad' : ''],
          ['Skipped', t.skipped, 'warn'],
          ['Total', t.total, ''],
        ].map(([k, v, c]) => h('div', { class: `card ${c}` }, h('b', {}, v), h('span', {}, k))),
      ),
      h('p', { class: 'dt-note' }, `Total duration ${(t.duration / 1000).toFixed(1)}s`),
      h('h4', {}, 'Test suites'),
      ...suites.map((x) =>
        h(
          'details',
          { class: `suite ${x.failed ? 'bad' : x.warn ? 'warn' : ''}`, open: x.failed > 0 || x.warn > 0 },
          h(
            'summary',
            {},
            h('span', { class: 'st' }, x.failed ? '✖' : x.warn ? '⚠' : '✔'),
            h('span', { class: 'nm' }, x.name),
            h('span', { class: 'ct' }, `${x.total - x.failed - x.skipped}/${x.total}`),
            h('span', { class: 'du' }, `${(x.durationMs / 1000).toFixed(1)}s`),
          ),
          h(
            'div',
            { class: 'suite__body' },
            h('p', {}, `Runner: ${x.tool} · skipped ${x.skipped} · failed ${x.failed}`),
            ...x.failures.map((f) =>
              h('div', { class: `fail ${f.warning ? 'warn' : ''}` }, h('b', {}, f.title), h('code', {}, f.file), h('pre', {}, f.message)),
            ),
          ),
        ),
      ),
      h('h4', {}, 'Coverage'),
      h(
        'div',
        { class: 'tc-cov' },
        ...[
          ['Statements', cov.statements],
          ['Branches', cov.branches],
          ['Functions', cov.functions],
          ['Lines', cov.lines],
        ].map(([k, v]) =>
          h(
            'div',
            { class: 'cv' },
            h('span', {}, k),
            h('span', { class: 'bar' }, h('i', { class: v >= COVERAGE_THRESHOLD ? 'ok' : 'warn', style: `width:${v}%` })),
            pct(v),
          ),
        ),
      ),
      h(
        'table',
        { class: 'dt-table' },
        h('thead', {}, h('tr', {}, ...['File', 'Stmts', 'Branch', 'Funcs', 'Lines'].map((x) => h('th', { scope: 'col' }, x)))),
        h(
          'tbody',
          {},
          ...cov.files.map((f) =>
            h(
              'tr',
              {},
              h('td', {}, f.file.replace('src/js/', '')),
              h('td', {}, pct(f.statements)),
              h('td', {}, pct(f.branches)),
              h('td', {}, pct(f.functions)),
              h('td', {}, pct(f.lines)),
            ),
          ),
        ),
      ),
    );
  }
  let key = '';
  store.subscribe((s) => {
    const k = `${s.scenario}${testsRan(s)}${s.checks.coverage}`;
    if (k !== key) {
      key = k;
      render(s);
    }
  });
  return root;
}
