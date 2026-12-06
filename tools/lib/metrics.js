// Reads every generated report and returns one `metrics` object. Nothing here is hard-coded: a missing or invalid report
// yields `null` for that metric, which the badge and report tools show as "unavailable" (never as passing).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const MINIMUM = 80;
const TARGET = 95;
const CSS_FLOOR = 70;
const METRICS = ['statements', 'branches', 'functions', 'lines'];
const REPO = 'domwokorach/UI-Digital-Transformation';

const abs = (p) => path.join(ROOT, p);
const errors = [];

/** Parsed JSON, or null when the file is missing or invalid (invalid files are recorded in `errors`). */
function readJSON(file) {
  if (!fs.existsSync(abs(file))) return null;
  try {
    return JSON.parse(fs.readFileSync(abs(file), 'utf8'));
  } catch (e) {
    errors.push(`${file}: invalid JSON (${e.message})`);
    return null;
  }
}

const git = (...args) => {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

const emptyCounts = () => ({ passed: 0, failed: 0, skipped: 0, flaky: 0, total: 0 });
function add(counts, status) {
  counts.total++;
  if (status === 'passed') counts.passed++;
  else if (status === 'flaky') {
    counts.passed++;
    counts.flaky++;
  } else if (status === 'skipped') counts.skipped++;
  else counts.failed++; // failed, timedOut, interrupted
}

/* ---------- Vitest (reports/unit-results.json) ---------- */
function unitResults() {
  const r = readJSON('reports/unit-results.json');
  if (!r || !Array.isArray(r.testResults)) return null;
  const out = { unit: emptyCounts(), integration: emptyCounts(), startTime: r.startTime ? new Date(r.startTime).toISOString() : null };
  for (const file of r.testResults) {
    const kind = /[\\/]tests[\\/]integration[\\/]/.test(file.name) ? 'integration' : 'unit';
    for (const t of file.assertionResults || [])
      add(out[kind], t.status === 'passed' ? 'passed' : t.status === 'failed' ? 'failed' : 'skipped');
  }
  return out;
}

/* ---------- Playwright (reports/results.json) ---------- */
function e2eResults() {
  const r = readJSON('reports/results.json');
  if (!r || !Array.isArray(r.suites)) return null;
  const tests = [];
  const walk = (suite, titles, file) => {
    const f = suite.file || file;
    const path_ = suite.title && suite.title !== f ? [...titles, suite.title] : titles;
    for (const spec of suite.specs || []) {
      for (const t of spec.tests || []) {
        // 'expected' = passed, 'unexpected' = failed, 'flaky' = passed on retry
        const status = t.status === 'expected' ? 'passed' : t.status === 'flaky' ? 'flaky' : t.status === 'skipped' ? 'skipped' : 'failed';
        tests.push({ project: t.projectName, category: (spec.file || f).split('/')[0], file: spec.file || f, groups: path_, status });
      }
    }
    for (const child of suite.suites || []) walk(child, path_, f);
  };
  for (const s of r.suites) walk(s, [], s.file);
  const count = (pred) => tests.filter(pred).reduce((c, t) => (add(c, t.status), c), emptyCounts());
  const ofCategories = (...cats) => count((t) => cats.includes(t.category));
  const ofProject = (name) => count((t) => t.project === name);
  const present = (c) => (c.total ? c : null);
  const viewport = (name) => present(count((t) => /responsive[\\/]layout\.spec/.test(t.file) && t.groups.includes(name)));
  return {
    startTime: r.stats?.startTime || null,
    all: present(count(() => true)),
    functional: present(ofCategories('functional')),
    visual: present(ofCategories('visual')),
    accessibility: present(ofCategories('accessibility')),
    responsive: present(ofCategories('responsive')),
    performance: present(ofCategories('performance')),
    security: present(ofCategories('security')),
    production: present(count((t) => t.project === 'production-build' && t.category === 'production')),
    regression: present(ofCategories('functional', 'responsive', 'visual')),
    crossBrowser: present(count((t) => ['firefox', 'webkit', 'mobile-chrome', 'mobile-safari'].includes(t.project))),
    browsers: Object.fromEntries(
      ['chromium', 'firefox', 'webkit', 'mobile-chrome', 'mobile-safari', 'production-build'].map((p) => [p, present(ofProject(p))]),
    ),
    viewports: { desktop: viewport('desktop'), tablet: viewport('tablet'), mobile: viewport('mobile') },
  };
}

/* ---------- coverage ---------- */
function coverage(dir) {
  const s = readJSON(`${dir}/coverage-summary.json`);
  if (!s?.total || !METRICS.every((m) => typeof s.total[m]?.pct === 'number')) return null;
  const out = { ...Object.fromEntries(METRICS.map((m) => [m, s.total[m].pct])) };
  out.lowest = Math.min(...METRICS.map((m) => out[m]));
  out.overall = out.lowest; // the headline figure is the weakest metric, never an average
  return out;
}

function cssCoverage() {
  const v8 = readJSON('reports/coverage-e2e/coverage-report.json');
  const css = (v8?.files || []).filter((f) => f.type === 'css');
  if (!css.length) return null;
  const sum = (k, f) => css.reduce((a, c) => a + c.summary[k][f], 0);
  return {
    bytes: (sum('bytes', 'covered') / sum('bytes', 'total')) * 100,
    lines: (sum('lines', 'covered') / sum('lines', 'total')) * 100,
    files: css.length,
  };
}

/* ---------- accessibility, security, performance ---------- */
function axe() {
  const dir = abs('reports/axe');
  if (!fs.existsSync(dir)) return null;
  let violations = 0;
  let manual = 0;
  let files = 0;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const j = readJSON(`reports/axe/${f}`);
    if (!j) continue;
    files++;
    violations += (j.violations || []).length;
    manual += (j.needsManualReview || []).length;
  }
  return files ? { violations, manual, scans: files } : null;
}

function audit() {
  const v = readJSON('reports/npm-audit.json')?.metadata?.vulnerabilities;
  return v
    ? { info: v.info || 0, low: v.low || 0, moderate: v.moderate || 0, high: v.high || 0, critical: v.critical || 0, total: v.total || 0 }
    : null;
}

function lighthouse() {
  const s = readJSON('reports/lighthouse-summary.json');
  if (!s?.rows?.length) return null;
  const worst = (key) => Math.min(...s.rows.map((r) => r[key]));
  return {
    date: s.date,
    runs: s.rows.length,
    performance: worst('performance'),
    accessibility: worst('accessibility'),
    bestPractices: worst('bestPractices'),
    seo: worst('seo'),
  };
}

/* ---------- other evidence ---------- */
const quality = () => readJSON('reports/quality-checks.json');
const deployment = () => readJSON('reports/deployment.json');
const acceptance = () => readJSON('docs/release-acceptance.json');

function versions() {
  const pkg = readJSON('package.json') || {};
  const lock = readJSON('package-lock.json') || {};
  const installed = (name) => lock.packages?.[`node_modules/${name}`]?.version || null;
  const nvmrc = fs.existsSync(abs('.nvmrc')) ? fs.readFileSync(abs('.nvmrc'), 'utf8').trim() : null;
  return {
    node: nvmrc,
    nodeEngines: pkg.engines?.node || null,
    lockfileVersion: lock.lockfileVersion || null,
    vite: installed('vite'),
    vitest: installed('vitest'),
    playwright: installed('@playwright/test'),
    eslint: installed('eslint'),
    prettier: installed('prettier'),
  };
}

function collect() {
  errors.length = 0;
  const unit = unitResults();
  const e2e = e2eResults();
  const unitCov = coverage('reports/coverage');
  const e2eCov = coverage('reports/coverage-e2e');
  const css = cssCoverage();
  const coverageGate = {
    unit: unitCov ? unitCov.lowest >= MINIMUM : null,
    e2e: e2eCov ? e2eCov.lowest >= MINIMUM : null,
    css: css ? Math.min(css.bytes, css.lines) >= CSS_FLOOR : null,
  };
  const gateValues = Object.values(coverageGate);
  const sha = process.env.GITHUB_SHA || git('rev-parse', 'HEAD');
  const dirty = !process.env.GITHUB_SHA && !!git('status', '--porcelain', '--', '.', ':!docs', ':!README.md');
  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null;
  return {
    constants: { MINIMUM, TARGET, CSS_FLOOR, REPO },
    commit: {
      sha,
      short: sha ? sha.slice(0, 7) : null,
      dirty,
      branch: process.env.GITHUB_REF_NAME || git('rev-parse', '--abbrev-ref', 'HEAD'),
    },
    source: process.env.GITHUB_ACTIONS ? 'GitHub Actions' : 'local run',
    runUrl,
    measuredAt: e2e?.startTime || unit?.startTime || null,
    unit,
    e2e,
    coverage: {
      unit: unitCov,
      e2e: e2eCov,
      css,
      gate: coverageGate,
      gatePassed: gateValues.some((v) => v === null) ? null : gateValues.every(Boolean),
    },
    axe: axe(),
    audit: audit(),
    lighthouse: lighthouse(),
    quality: quality(),
    deployment: deployment(),
    acceptance: acceptance(),
    versions: versions(),
    distBuilt: fs.existsSync(abs('dist/index.html')),
    errors: [...errors],
  };
}

module.exports = { collect, ROOT, MINIMUM, TARGET, CSS_FLOOR, REPO, METRICS };
