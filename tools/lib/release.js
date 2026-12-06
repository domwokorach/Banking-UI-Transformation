// Release decision from measured evidence only. The simulated Jenkins pipeline and Vercel deployment are not inputs.
//   GO              every mandatory check passed, and no accepted-risk file is needed
//   CONDITIONAL GO  every mandatory check passed, non-blocking warnings exist and are all listed in docs/release-acceptance.json
//   NO-GO           a mandatory test or quality gate failed
//   PENDING         required evidence is missing, so the decision cannot be made
const failed = (c) => !!c && c.failed > 0;

function assess(m) {
  const checks = []; // { id, name, state: pass|fail|missing, detail }
  const check = (id, name, state, detail) => checks.push({ id, name, state, detail });
  const tests = (id, name, c) =>
    check(
      id,
      name,
      !c ? 'missing' : c.total === 0 ? 'missing' : failed(c) ? 'fail' : 'pass',
      c ? `${c.passed} passed, ${c.failed} failed, ${c.skipped} skipped` : 'no report',
    );

  tests('unit', 'Unit tests', m.unit?.unit);
  tests('integration', 'Integration tests', m.unit?.integration);
  tests('e2e', 'Browser E2E tests (all Playwright projects)', m.e2e?.all);
  const gate = m.coverage.gate;
  const state = (v) => (v === null ? 'missing' : v ? 'pass' : 'fail');
  check(
    'coverage-unit',
    `Unit coverage >= ${m.constants.MINIMUM}%`,
    state(gate.unit),
    m.coverage.unit ? `lowest metric ${m.coverage.unit.lowest.toFixed(2)}%` : 'no report',
  );
  check(
    'coverage-e2e',
    `Browser E2E coverage >= ${m.constants.MINIMUM}%`,
    state(gate.e2e),
    m.coverage.e2e ? `lowest metric ${m.coverage.e2e.lowest.toFixed(2)}%` : 'no report',
  );
  check(
    'coverage-css',
    `CSS coverage >= ${m.constants.CSS_FLOOR}%`,
    state(gate.css),
    m.coverage.css ? `${m.coverage.css.bytes.toFixed(2)}% bytes, ${m.coverage.css.lines.toFixed(2)}% lines` : 'no report',
  );
  check(
    'axe',
    'Automated accessibility scan: no violations',
    !m.axe ? 'missing' : m.axe.violations ? 'fail' : 'pass',
    m.axe ? `${m.axe.violations} violations in ${m.axe.scans} scans` : 'no report',
  );
  const a = m.audit;
  check(
    'audit',
    'Dependency audit: no moderate or worse vulnerabilities',
    !a ? 'missing' : a.moderate + a.high + a.critical ? 'fail' : 'pass',
    a ? `${a.total} vulnerabilities` : 'no report',
  );
  check(
    'lighthouse',
    'Lighthouse audits executed',
    m.lighthouse ? 'pass' : 'missing',
    m.lighthouse ? `${m.lighthouse.runs} runs` : 'no report',
  );
  const q = m.quality;
  check(
    'eslint',
    'ESLint',
    !q?.eslint ? 'missing' : q.eslint.errors ? 'fail' : 'pass',
    q?.eslint ? `${q.eslint.errors} errors, ${q.eslint.warnings} warnings` : 'no report',
  );
  check(
    'prettier',
    'Prettier',
    !q?.prettier ? 'missing' : q.prettier.unformatted ? 'fail' : 'pass',
    q?.prettier ? `${q.prettier.unformatted} unformatted files` : 'no report',
  );

  const warnings = []; // { id, text }
  const warn = (id, text) => warnings.push({ id, text });
  for (const [name, c] of [
    ['unit', m.unit?.unit],
    ['integration', m.unit?.integration],
    ['e2e', m.e2e?.all],
  ])
    if (c?.skipped) warn(`skipped-${name}`, `${c.skipped} ${name} tests skipped`);
  if (m.e2e?.all?.flaky) warn('flaky-e2e', `${m.e2e.all.flaky} E2E tests passed only on retry`);
  if (m.audit?.low) warn('audit-low', `${m.audit.low} low-severity dependency vulnerabilities`);
  if (m.lighthouse)
    for (const k of ['performance', 'accessibility', 'bestPractices', 'seo'])
      if (m.lighthouse[k] < 90) warn(`lighthouse-${k}`, `Lighthouse ${k} lowest score ${m.lighthouse[k]} (< 90)`);

  const accepted = new Set((m.acceptance?.acceptedRisks || []).map((r) => r.id));
  const unaccepted = warnings.filter((w) => !accepted.has(w.id));
  let decision;
  if (checks.some((c) => c.state === 'fail')) decision = 'NO-GO';
  else if (checks.some((c) => c.state === 'missing')) decision = 'PENDING';
  else if (warnings.length && !unaccepted.length) decision = 'CONDITIONAL GO';
  else decision = 'GO';
  return { decision, checks, warnings, unaccepted };
}

module.exports = { assess };
