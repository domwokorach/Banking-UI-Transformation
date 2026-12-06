// Combines the measured coverage reports into one summary, enforces the thresholds and writes the README badge.
//
//   reports/coverage/       Vitest + V8 (unit and integration, jsdom)  -> JS statements / branches / functions / lines
//   reports/coverage-e2e/   Playwright + Chromium (real browser)       -> JS (same metrics) and CSS (used bytes / lines)
//
// The two reports are NOT merged: they come from different runtimes (jsdom vs Chromium), so adding their counts would
// double count shared statements. Each is judged against the thresholds on its own.
//
//   node tools/coverage-report.js                 print summary, write reports/coverage-summary.md and the badge
//   node tools/coverage-report.js --require-e2e   also fail when the browser coverage report is missing (CI)
//
// The per-metric badges (statements, branches, ...) are written by tools/generate-badges.js from the same reports.
//
// Exit code 1 when a mandatory threshold is not met. Writes to $GITHUB_STEP_SUMMARY when it is set.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MINIMUM = 80; // mandatory minimum for every enforced metric
const TARGET = 95; // preferred target (reported, never fails the build)
const CSS_FLOOR = 70; // regression floor for CSS used-bytes/lines; see README (state/breakpoint rules are never all exercised)
const METRICS = ['statements', 'branches', 'functions', 'lines'];
const BADGE_FILE = path.join(ROOT, 'docs/badges/coverage.svg');
const MARKDOWN_FILE = path.join(ROOT, 'reports/coverage-summary.md');
const DOCS_MARKDOWN_FILE = path.join(ROOT, 'docs/reports/coverage-summary.md'); // committed copy, linked from the README

const args = new Set(process.argv.slice(2));
const requireE2E = args.has('--require-e2e');

const readJSON = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const rel = (p) => path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join('/');
const pct = (n) => `${Number(n).toFixed(2)}%`;

/* ---------- load ---------- */
const unit = {
  name: 'Unit + integration (Vitest, V8, jsdom)',
  dir: 'reports/coverage',
  summary: readJSON(path.join(ROOT, 'reports/coverage/coverage-summary.json')),
  final: readJSON(path.join(ROOT, 'reports/coverage/coverage-final.json')),
};
const e2e = {
  name: 'Browser E2E (Playwright, Chromium)',
  dir: 'reports/coverage-e2e',
  summary: readJSON(path.join(ROOT, 'reports/coverage-e2e/coverage-summary.json')),
  final: readJSON(path.join(ROOT, 'reports/coverage-e2e/coverage-final.json')),
  v8: readJSON(path.join(ROOT, 'reports/coverage-e2e/coverage-report.json')),
};

const failures = [];
const notes = [];

if (!unit.summary) failures.push(`Missing ${unit.dir}/coverage-summary.json: run "npm run test:coverage" first.`);
if (!e2e.summary) {
  const msg = `Missing ${e2e.dir}/coverage-summary.json: run "npm run test:coverage:e2e" to include browser coverage.`;
  (requireE2E ? failures : notes).push(msg);
}

/* ---------- helpers ---------- */
const jsRows = (suite) =>
  Object.entries(suite.summary)
    .filter(([file]) => file !== 'total')
    .map(([file, m]) => ({ file: rel(file), m }))
    .filter((r) => r.file.endsWith('.js'))
    .sort((a, b) => a.file.localeCompare(b.file));

const status = (value, floor = MINIMUM) =>
  value < floor ? 'FAIL' : value >= TARGET ? 'PASS (target met)' : `PASS (below ${TARGET}% target)`;

function enforce(label, totals, floor = MINIMUM) {
  for (const metric of METRICS) {
    if (totals[metric].pct < floor) failures.push(`${label}: ${metric} ${pct(totals[metric].pct)} is below the ${floor}% minimum.`);
  }
}

/** Uncovered functions, lines and branches from an istanbul-format coverage-final.json. */
function uncovered(final) {
  const out = [];
  for (const [file, d] of Object.entries(final || {})) {
    const lines = new Set();
    for (const [id, loc] of Object.entries(d.statementMap))
      if (d.s[id] === 0) for (let l = loc.start.line; l <= loc.end.line; l++) lines.add(l);
    const functions = Object.entries(d.fnMap)
      .filter(([id]) => d.f[id] === 0)
      .map(([, f]) => `${f.name} (line ${f.loc.start.line})`);
    const branches = [];
    for (const [id, b] of Object.entries(d.branchMap)) {
      d.b[id].forEach((count, i) => {
        if (count === 0) branches.push(`${b.type} #${i + 1} (line ${b.locations[i]?.start?.line ?? b.loc.start.line})`);
      });
    }
    if (lines.size || functions.length || branches.length) out.push({ file: rel(file), lines: ranges([...lines]), functions, branches });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

function ranges(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? `${sorted[i]}` : `${sorted[i]}-${sorted[j]}`);
    i = j + 1;
  }
  return parts.join(', ');
}

/* ---------- evaluate ---------- */
const overall = [];

if (unit.summary) {
  const t = unit.summary.total;
  enforce('Unit/integration', t);
  overall.push({ suite: unit.name, ...Object.fromEntries(METRICS.map((m) => [m, t[m].pct])), floor: MINIMUM });
}
let e2eCss = null;
if (e2e.summary) {
  const t = e2e.summary.total;
  enforce('Browser E2E (JS)', t);
  overall.push({ suite: `${e2e.name}: JavaScript`, ...Object.fromEntries(METRICS.map((m) => [m, t[m].pct])), floor: MINIMUM });
  const css = (e2e.v8?.files || []).filter((f) => f.type === 'css');
  if (css.length) {
    const sum = (k, f) => css.reduce((a, c) => a + c.summary[k][f], 0);
    e2eCss = {
      bytes: (sum('bytes', 'covered') / sum('bytes', 'total')) * 100,
      lines: (sum('lines', 'covered') / sum('lines', 'total')) * 100,
      files: css
        .map((c) => ({ file: c.sourcePath, bytes: c.summary.bytes.pct, lines: c.summary.lines.pct }))
        .sort((a, b) => a.file.localeCompare(b.file)),
    };
    for (const k of ['bytes', 'lines'])
      if (e2eCss[k] < CSS_FLOOR) failures.push(`Browser E2E (CSS): used ${k} ${pct(e2eCss[k])} is below the ${CSS_FLOOR}% floor.`);
  } else if (e2e.v8) {
    failures.push('Browser E2E: no CSS coverage was recorded.');
  }
}

/* ---------- render ---------- */
const lowest = unit.summary ? Math.min(...METRICS.map((m) => unit.summary.total[m].pct)) : null;
const md = [];
md.push('## Code coverage', '');
md.push(
  `Mandatory minimum **${MINIMUM}%** per metric, preferred target **${TARGET}%**. Unit and browser coverage are measured separately and are not merged.`,
  '',
);
md.push('| Suite | Statements | Branches | Functions | Lines | Result |', '| --- | ---: | ---: | ---: | ---: | --- |');
for (const o of overall)
  md.push(
    `| ${o.suite} | ${pct(o.statements)} | ${pct(o.branches)} | ${pct(o.functions)} | ${pct(o.lines)} | ${status(Math.min(...METRICS.map((m) => o[m])))} |`,
  );
if (e2eCss)
  md.push(
    `| ${e2e.name}: CSS (used bytes / lines) | n/a | n/a | n/a | ${pct(e2eCss.lines)} (bytes ${pct(e2eCss.bytes)}) | ${status(Math.min(e2eCss.bytes, e2eCss.lines), CSS_FLOOR)}, floor ${CSS_FLOOR}% |`,
  );
md.push('');
for (const n of notes) md.push(`> ${n}`, '');

for (const suite of [unit, e2e]) {
  if (!suite.summary) continue;
  md.push(`### ${suite.name}: files`, '', '| File | Statements | Branches | Functions | Lines |', '| --- | ---: | ---: | ---: | ---: |');
  for (const { file, m } of jsRows(suite)) md.push(`| \`${file}\` | ${METRICS.map((k) => pct(m[k].pct)).join(' | ')} |`);
  md.push('');
  const gaps = uncovered(suite.final);
  if (gaps.length) {
    md.push(`<details><summary>${suite.name}: uncovered code</summary>`, '');
    for (const g of gaps) {
      md.push(`- \`${g.file}\``);
      if (g.lines) md.push(`  - lines: ${g.lines}`);
      if (g.functions.length) md.push(`  - functions: ${g.functions.join(', ')}`);
      if (g.branches.length) md.push(`  - branches: ${g.branches.join(', ')}`);
    }
    md.push('', '</details>', '');
  } else {
    md.push(`${suite.name}: every statement, function and branch is covered.`, '');
  }
}
if (e2eCss) {
  md.push('### Browser E2E: CSS files', '', '| File | Used bytes | Used lines |', '| --- | ---: | ---: |');
  for (const f of e2eCss.files) md.push(`| \`${f.file}\` | ${pct(f.bytes)} | ${pct(f.lines)} |`);
  md.push('');
}
md.push(failures.length ? `**Coverage check failed:**\n${failures.map((f) => `- ${f}`).join('\n')}` : '**Coverage check passed.**', '');
const markdown = md.join('\n');

fs.mkdirSync(path.dirname(MARKDOWN_FILE), { recursive: true });
fs.writeFileSync(MARKDOWN_FILE, markdown);
fs.mkdirSync(path.dirname(DOCS_MARKDOWN_FILE), { recursive: true });
fs.writeFileSync(DOCS_MARKDOWN_FILE, markdown);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);

/* ---------- terminal ---------- */
const line = (cols) => cols.map((c, i) => (i === 0 ? String(c).padEnd(46) : String(c).padStart(11))).join('');
console.log(`\nCoverage summary (minimum ${MINIMUM}%, target ${TARGET}%)\n`);
console.log(line(['Suite', 'Statements', 'Branches', 'Functions', 'Lines']));
for (const o of overall) console.log(line([o.suite.replace(/ \(.*?\)/, ''), ...METRICS.map((m) => pct(o[m]))]));
if (e2eCss) console.log(line(['Browser E2E: CSS (used bytes/lines)', '', '', `${pct(e2eCss.bytes)}`, `${pct(e2eCss.lines)}`]));
for (const suite of [unit, e2e]) {
  const gaps = uncovered(suite.final);
  if (!suite.summary) continue;
  console.log(`\n${suite.name}: uncovered code${gaps.length ? '' : ': none'}`);
  for (const g of gaps) {
    console.log(`  ${g.file}`);
    if (g.lines) console.log(`    lines     ${g.lines}`);
    if (g.functions.length) console.log(`    functions ${g.functions.join(', ')}`);
    if (g.branches.length) console.log(`    branches  ${g.branches.join(', ')}`);
  }
}
for (const n of notes) console.log(`\nNote: ${n}`);

/* ---------- badge (unit coverage: lowest of the four metrics, measured by this run) ---------- */
if (lowest !== null) {
  const { renderBadge, coverageBadge } = require('./lib/badge');
  const badge = coverageBadge(
    'unit coverage',
    lowest,
    'unit coverage: lowest of statements, branches, functions and lines (Vitest, V8, jsdom)',
  );
  const svg = renderBadge(badge);
  fs.mkdirSync(path.dirname(BADGE_FILE), { recursive: true });
  if (!fs.existsSync(BADGE_FILE) || fs.readFileSync(BADGE_FILE, 'utf8') !== svg) fs.writeFileSync(BADGE_FILE, svg);
  console.log(`\nBadge: ${rel(BADGE_FILE)} (${badge.value})`);
}

if (failures.length) {
  console.error(`\nCoverage check FAILED:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('\nCoverage check passed.');
