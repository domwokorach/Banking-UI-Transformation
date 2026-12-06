// Generates every SVG badge in docs/badges/ from measured reports (see tools/lib/metrics.js). Nothing is hard-coded:
// a missing or invalid report produces a grey "unavailable" badge, never a passing one.
//
//   node tools/generate-badges.js            write the badges
//   node tools/generate-badges.js --check    verify every badge exists, is well-formed and accessible; warn when it differs from
//                                            the current reports (add --strict to fail on that difference)
const fs = require('node:fs');
const path = require('node:path');
const { COLORS, renderBadge, coverageBadge, scoreBadge, testBadge } = require('./lib/badge');
const { collect, ROOT, MINIMUM, REPO } = require('./lib/metrics');
const { assess } = require('./lib/release');

const DIR = path.join(ROOT, 'docs/badges');
const args = new Set(process.argv.slice(2));

function build(m) {
  const b = {};
  const v = m.versions;
  const tech = (file, label, value, color) => (b[`tech-${file}`] = { label, value, color });
  tech('html5', 'HTML', '5', '#e34f26');
  tech('css3', 'CSS', '3', '#1572b6');
  tech('javascript', 'JavaScript', 'ES6+', '#c9a800');
  tech('vite', 'Vite', v.vite || 'unknown', '#646cff');
  tech('node', 'Node.js', v.node ? `${v.node} (.nvmrc)` : 'unknown', '#5fa04e');
  tech('npm', 'npm', v.lockfileVersion ? `lockfile v${v.lockfileVersion}` : 'unknown', '#cb3837');
  tech('git', 'Git', 'version control', '#f05032');
  tech('github', 'GitHub', REPO.split('/')[0], '#24292f');
  tech('vitest', 'Vitest', v.vitest || 'unknown', '#6e9f18');
  tech('playwright', 'Playwright', v.playwright || 'unknown', '#2ead33');
  tech('eslint', 'ESLint', v.eslint || 'unknown', '#4b32c3');
  tech('prettier', 'Prettier', v.prettier || 'unknown', '#c188c1');
  tech('jenkins', 'Jenkins', 'simulated', COLORS.blue);
  tech('vercel', 'Vercel', 'hosting', '#000');

  const unit = m.coverage.unit;
  const e2e = m.coverage.e2e;
  const css = m.coverage.css;
  const u = (k) => unit?.[k];
  b.coverage = coverageBadge(
    'unit coverage',
    unit?.lowest,
    `unit coverage: lowest of statements, branches, functions and lines (Vitest, V8, jsdom)`,
  );
  for (const k of ['statements', 'branches', 'functions', 'lines'])
    b[`unit-${k}`] = coverageBadge(`unit ${k}`, u(k), `Unit and integration ${k} coverage (Vitest, V8, jsdom)`);
  b['e2e-coverage'] = coverageBadge(
    'e2e coverage',
    e2e?.lowest,
    'Browser E2E JavaScript coverage: lowest of statements, branches, functions and lines (Playwright, Chromium)',
  );
  for (const k of ['statements', 'branches', 'functions', 'lines'])
    b[`e2e-${k}`] = coverageBadge(`e2e ${k}`, e2e?.[k], `Browser E2E ${k} coverage (Playwright, Chromium)`);
  const cssBadge = (label, pct, what) => {
    const bd = coverageBadge(label, pct, `${what} used by the browser E2E run (floor ${m.constants.CSS_FLOOR}%)`);
    if (pct !== undefined && pct !== null)
      bd.color = pct >= m.constants.CSS_FLOOR ? (pct >= 90 ? COLORS.green : COLORS.yellowgreen) : COLORS.red;
    return bd;
  };
  b['css-bytes'] = cssBadge('css bytes used', css?.bytes, 'CSS bytes');
  b['css-lines'] = cssBadge('css lines used', css?.lines, 'CSS lines');

  const t = (label, c, what) =>
    testBadge(label, c, `${what}${c ? `: ${c.passed} passed, ${c.failed} failed, ${c.skipped} skipped of ${c.total}` : ''}`);
  const e = m.e2e;
  b['unit-tests'] = t('unit tests', m.unit?.unit, 'Unit tests (Vitest)');
  b['integration-tests'] = t('integration tests', m.unit?.integration, 'Integration tests (Vitest)');
  b['functional-tests'] = t('functional tests', e?.functional, 'Functional tests (Playwright)');
  b['e2e-tests'] = t('e2e tests', e?.all, 'All Playwright tests across every project');
  b['regression-tests'] = t('regression tests', e?.regression, 'Regression suite: functional, responsive and visual specs');
  b['visual-regression'] = t('visual regression', e?.visual, 'Pixel-snapshot comparison (Playwright)');
  b['accessibility-tests'] = t('accessibility tests', e?.accessibility, 'Accessibility specs (axe-core, keyboard, structure)');
  b['responsive-tests'] = t('responsive tests', e?.responsive, 'Responsive specs, 320px to 4K');
  b['cross-browser-tests'] = t('cross-browser tests', e?.crossBrowser, 'Firefox, WebKit, Pixel 7 and iPhone 14 projects');
  b['production-build-tests'] = t('production build', e?.production, 'Tests against the built dist/ output');
  b['performance-tests'] = t('performance tests', e?.performance, 'Transfer-size budgets and layout shift on the production build');

  const total = [m.unit?.unit, m.unit?.integration, e?.all];
  const sum = (key) => (total.every(Boolean) ? total.reduce((a, c) => a + c[key], 0) : null);
  const count = (label, key, color, title) => {
    const n = sum(key);
    return n === null
      ? { label, value: 'unavailable', color: COLORS.grey, title: `${label}: unavailable (a test report is missing)` }
      : { label, value: String(n), color: color(n), title };
  };
  b['tests-passed'] = count('tests passed', 'passed', () => COLORS.brightgreen, 'Unit + integration + Playwright tests that passed');
  b['tests-failed'] = count('tests failed', 'failed', (n) => (n ? COLORS.red : COLORS.brightgreen), 'Tests that failed');
  b['tests-skipped'] = count('tests skipped', 'skipped', () => COLORS.grey, 'Tests that were skipped (not executed)');

  for (const [file, label, c] of [
    ['chromium', 'chromium', e?.browsers.chromium],
    ['firefox', 'firefox', e?.browsers.firefox],
    ['webkit', 'webkit', e?.browsers.webkit],
    ['mobile-chrome', 'mobile chrome', e?.browsers['mobile-chrome']],
    ['mobile-safari', 'mobile safari', e?.browsers['mobile-safari']],
    ['production-build', 'production build', e?.browsers['production-build']],
  ])
    b[file] = t(label, c, `Playwright project ${file}`);
  for (const name of ['desktop', 'tablet', 'mobile'])
    b[`responsive-${name}`] = t(`${name} layout`, e?.viewports[name], `Responsive layout tests at ${name} viewport`);

  const ax = m.axe;
  b.accessibility = ax
    ? {
        label: 'axe violations',
        value: String(ax.violations),
        color: ax.violations ? COLORS.red : COLORS.brightgreen,
        title: `axe-core automated scan: ${ax.violations} violations across ${ax.scans} page scans. Automated checks cannot prove WCAG conformance; ${ax.manual} items need manual review.`,
      }
    : { label: 'axe violations', value: 'unavailable', color: COLORS.grey };
  const a = m.audit;
  b.security = a
    ? {
        label: 'npm audit',
        value: a.total ? `${a.total} vulnerabilities` : '0 vulnerabilities',
        color: a.moderate + a.high + a.critical ? COLORS.red : a.low ? COLORS.amber : COLORS.brightgreen,
        title: `npm audit: ${a.critical} critical, ${a.high} high, ${a.moderate} moderate, ${a.low} low`,
      }
    : { label: 'npm audit', value: 'unavailable', color: COLORS.grey };
  const lh = m.lighthouse;
  for (const [file, label, key] of [
    ['performance', 'performance', 'performance'],
    ['accessibility', 'accessibility', 'accessibility'],
    ['best-practices', 'best practices', 'bestPractices'],
    ['seo', 'seo', 'seo'],
  ])
    b[`lighthouse-${file}`] = scoreBadge(
      `lighthouse ${label}`,
      lh?.[key],
      `Lowest Lighthouse ${label} score across ${lh?.runs} runs (3 pages, mobile and desktop, production build)`,
    );

  const q = m.quality;
  b.eslint = !q?.eslint
    ? { label: 'eslint', value: 'unavailable', color: COLORS.grey }
    : q.eslint.errors
      ? { label: 'eslint', value: `${q.eslint.errors} errors`, color: COLORS.red }
      : {
          label: 'eslint',
          value: q.eslint.warnings ? `${q.eslint.warnings} warnings` : 'passing',
          color: q.eslint.warnings ? COLORS.amber : COLORS.brightgreen,
        };
  b.prettier = !q?.prettier
    ? { label: 'prettier', value: 'unavailable', color: COLORS.grey }
    : q.prettier.unformatted
      ? { label: 'prettier', value: `${q.prettier.unformatted} unformatted`, color: COLORS.red }
      : { label: 'prettier', value: 'formatted', color: COLORS.brightgreen };

  const g = m.coverage.gatePassed;
  b['coverage-threshold'] = {
    label: 'coverage gate',
    value: g === null ? 'unavailable' : g ? `passed (min ${MINIMUM}%)` : 'failed',
    color: g === null ? COLORS.grey : g ? COLORS.brightgreen : COLORS.red,
    title: `Unit, browser and CSS coverage thresholds (minimum ${MINIMUM}%, CSS floor ${m.constants.CSS_FLOOR}%)`,
  };
  const p = m.e2e?.production;
  b.build = !p
    ? { label: 'build', value: 'unverified', color: COLORS.grey, title: 'No production build test results' }
    : {
        label: 'build',
        value: p.failed ? 'failed' : 'passed',
        color: p.failed ? COLORS.red : COLORS.brightgreen,
        title: 'vite build output verified by the production tests',
      };
  const r = assess(m);
  const okChecks = r.checks.filter((c) => c.state === 'pass').length;
  b['quality-gate'] = {
    label: 'quality gate',
    value: r.decision === 'PENDING' ? 'pending' : r.checks.some((c) => c.state === 'fail') ? 'failed' : 'passed',
    color: r.decision === 'PENDING' ? COLORS.grey : r.checks.some((c) => c.state === 'fail') ? COLORS.red : COLORS.brightgreen,
    title: `${okChecks} of ${r.checks.length} mandatory checks passed`,
  };
  const color = { GO: COLORS.brightgreen, 'CONDITIONAL GO': COLORS.amber, 'NO-GO': COLORS.red, PENDING: COLORS.grey }[r.decision];
  b['release-readiness'] = {
    label: 'release readiness',
    value: r.decision,
    color,
    title: `Release decision from measured results: ${r.decision} (${okChecks} of ${r.checks.length} mandatory checks passed). The simulated Jenkins pipeline is not an input.`,
  };
  const d = m.deployment;
  b['production-deployment'] = !d
    ? {
        label: 'production',
        value: 'not verified',
        color: COLORS.grey,
        title: 'Production URL has not been probed (run npm run deployment:verify)',
      }
    : {
        label: 'production',
        value: d.ok ? `HTTP ${d.status}` : `HTTP ${d.status || 'error'}`,
        color: d.ok ? COLORS.brightgreen : COLORS.red,
        title: `${d.url} responded ${d.status} at ${d.checkedAt}. Deployment health says nothing about QA results.`,
      };
  return b;
}

const render = (b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, renderBadge(v)]));

function check(rendered) {
  const problems = [];
  const warnings = [];
  for (const [name, svg] of Object.entries(rendered)) {
    const file = path.join(DIR, `${name}.svg`);
    if (!fs.existsSync(file)) {
      problems.push(`${name}.svg is missing`);
      continue;
    }
    const cur = fs.readFileSync(file, 'utf8');
    if (!/^<svg [^>]*role="img"[^>]*aria-label="[^"]+"[^>]*><title>[^<]+<\/title>/.test(cur) || !cur.trimEnd().endsWith('</svg>'))
      problems.push(`${name}.svg is not a well-formed accessible badge`);
    else if (cur !== svg) warnings.push(`${name}.svg differs from the current reports`);
  }
  const known = new Set(Object.keys(rendered).map((n) => `${n}.svg`));
  for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith('.svg') && !known.has(n)))
    warnings.push(`${f} is not produced by the generator`);
  return { problems, warnings };
}

const metrics = collect();
for (const e of metrics.errors) console.error(`warning: ${e}`);
const rendered = render(build(metrics));
fs.mkdirSync(DIR, { recursive: true });

if (args.has('--check')) {
  const { problems, warnings } = check(rendered);
  for (const w of warnings) console.warn(`${args.has('--strict') ? 'error' : 'warning'}: ${w}`);
  for (const p of problems) console.error(`error: ${p}`);
  const bad = problems.length || (args.has('--strict') && warnings.length);
  console.log(
    bad
      ? `Badge check FAILED (${problems.length + (args.has('--strict') ? warnings.length : 0)} problems).`
      : `Badge check passed (${Object.keys(rendered).length} badges${warnings.length ? `, ${warnings.length} out of date` : ''}).`,
  );
  process.exit(bad ? 1 : 0);
}

let changed = 0;
for (const [name, svg] of Object.entries(rendered)) {
  const file = path.join(DIR, `${name}.svg`);
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== svg) {
    fs.writeFileSync(file, svg);
    changed++;
  }
}
console.log(`Badges: ${Object.keys(rendered).length} in docs/badges (${changed} written).`);
