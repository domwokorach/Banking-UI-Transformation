// Release quality gates derived purely from shared state (so every panel agrees on GO / NO-GO).
import { buildResults, totals, buildCoverage, COVERAGE_THRESHOLD } from './data/demo-test-results.js';

export const testsRan = (s) => s.checks.test || s.checks.unit || s.pipeline.nodes.build === 'success';

export function computeGates(s) {
  const n = s.pipeline.nodes;
  const ran = testsRan(s);
  const t = totals(buildResults(s.scenario));
  const cov = buildCoverage(s.scenario);
  const G = (id, label, status, detail, mandatory = true) => ({ id, label, status, detail, mandatory });
  const gates = [];
  gates.push(
    G(
      'build',
      'Build validation',
      n.build === 'success' ? 'pass' : n.build === 'failed' ? 'fail' : 'pending',
      n.build === 'success' ? 'Lint, unit tests and vite build succeeded' : 'Build stage has not passed yet',
    ),
  );
  gates.push(
    G(
      'tests',
      'Test results',
      !ran && n.uat === 'pending' ? 'pending' : t.failed ? 'fail' : s.scenario === 'warning' ? 'warn' : 'pass',
      !ran && n.uat === 'pending'
        ? 'Tests not executed yet'
        : `${t.passed}/${t.total} passed, ${t.failed} failed, ${t.skipped} skipped${s.scenario === 'warning' ? ', 1 a11y warning' : ''}`,
    ),
  );
  gates.push(
    G(
      'review',
      'Code review status',
      s.review === 'approved' ? 'pass' : s.review === 'changes-requested' ? 'fail' : 'pending',
      s.review === 'approved'
        ? 'Pull request approved by 2 reviewers'
        : s.review === 'changes-requested'
          ? 'Changes requested'
          : 'Pull request awaiting approval',
    ),
  );
  const covOk = cov.branches >= COVERAGE_THRESHOLD;
  const reg = !ran ? 'pending' : t.failed ? 'fail' : covOk ? 'pass' : 'warn';
  gates.push(
    G(
      'regression',
      'Regression risk',
      reg,
      !ran
        ? 'No regression evidence yet'
        : t.failed
          ? 'HIGH: regression failures detected'
          : covOk
            ? 'LOW: 30/30 regression tests pass'
            : `MEDIUM: branch coverage ${cov.branches}% < ${COVERAGE_THRESHOLD}%`,
    ),
  );
  const staged = n['staging-deploy'] === 'success';
  const uat = n.uat;
  gates.push(
    G(
      'readiness',
      'Deployment readiness',
      uat === 'failed' ? 'fail' : staged && (uat === 'success' || uat === 'warning') ? (uat === 'warning' ? 'warn' : 'pass') : 'pending',
      uat === 'failed'
        ? 'UAT failed on staging'
        : staged && uat !== 'pending'
          ? 'Staging healthy, UAT complete'
          : 'Staging + UAT not complete',
    ),
  );
  gates.push(
    G(
      'security',
      'Security checks',
      n['archive-ui'] === 'success' ? (s.scenario === 'warning' ? 'warn' : 'pass') : 'pending',
      n['archive-ui'] === 'success'
        ? s.scenario === 'warning'
          ? 'npm audit: 1 low advisory in a dev dependency (accepted)'
          : 'npm audit: 0 vulnerabilities; no secrets detected'
        : 'Security scan has not run',
    ),
  );
  gates.push(
    G(
      'defects',
      'Known defects',
      s.defect === 'fixed' ? 'pass' : 'fail',
      s.defect === 'fixed' ? 'DEF-101 resolved, 0 open major defects' : 'DEF-101 (major): dashboard layout breaks at <600px is OPEN',
    ),
  );
  gates.push(
    G(
      'rollback',
      'Rollback readiness',
      n['archive-api'] === 'success' ? 'pass' : 'pending',
      n['archive-api'] === 'success' ? 'Artifacts archived, snapshot + blue/green slot ready' : 'No rollback artifact yet',
    ),
  );
  const ap = s.approval;
  const approval = G(
    'approval',
    'Production approval',
    ap === 'approved' ? 'pass' : ap === 'rejected' ? 'fail' : 'pending',
    ap === 'approved'
      ? 'Approved by release-manager'
      : ap === 'rejected'
        ? 'Rejected'
        : ap === 'requested'
          ? 'Awaiting approver'
          : 'Not requested',
    false,
  );
  return [...gates, approval];
}

export function decide(gates) {
  const mand = gates.filter((g) => g.mandatory);
  const blockers = mand.filter((g) => g.status === 'fail' || g.status === 'pending');
  if (blockers.length)
    return { decision: 'NO-GO', cls: 'nogo', reason: blockers.map((b) => `${b.label}: ${b.detail}`).join(' · '), blockers };
  const warns = mand.filter((g) => g.status === 'warn');
  if (warns.length)
    return {
      decision: 'CONDITIONAL GO',
      cls: 'cgo',
      reason: warns.map((b) => b.label).join(', ') + ' carry accepted minor risk',
      blockers: [],
    };
  return { decision: 'GO', cls: 'go', reason: 'All mandatory quality gates passed', blockers: [] };
}

export const canApproveFrom = (store) => () => {
  const d = decide(computeGates(store.get()));
  return d.decision === 'NO-GO'
    ? { ok: false, reason: d.blockers[0] ? `${d.blockers[0].label} (${d.blockers[0].detail})` : d.reason }
    : { ok: true };
};
