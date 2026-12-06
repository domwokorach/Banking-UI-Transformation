import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createStore } from '../../src/js/engineering/store.js';
import { createTerminal } from '../../src/js/engineering/components/terminal.js';
import { createDevtools } from '../../src/js/engineering/components/devtools.js';
import { createCodeReview } from '../../src/js/engineering/components/code-review.js';
import { createTestCoverage } from '../../src/js/engineering/components/test-coverage.js';
import { createRelease } from '../../src/js/engineering/components/release-assessment.js';
import { createJenkins } from '../../src/js/engineering/components/jenkins-pipeline.js';
import { createPipeline } from '../../src/js/engineering/pipeline-engine.js';

beforeEach(() =>
  vi.stubGlobal('matchMedia', (q) => ({ matches: /reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} })),
);

describe('engineering components', () => {
  it('terminal runs commands sequentially and applies git effects (simulation only)', async () => {
    const store = createStore();
    const term = createTerminal({ store, speed: 50 });
    document.body.append(term.el);
    await term.sequence(['git-checkout', 'git-add', 'git-commit', 'git-push', 'npm-lint']);
    await term.run('rm -rf /');
    expect(store.get().branch).toBe('fix/dashboard-responsive-layout');
    expect(store.get().git).toMatchObject({ staged: true, committed: true, pushed: true });
    expect(store.get().checks.lint).toBe(true);
    expect(term.el.textContent).toContain('nothing is pushed');
    expect(term.el.textContent).toContain('command not found');
    store.set({ scenario: 'failure' });
    await term.run('npm-e2e');
    expect(store.get().checks.e2e).toBe(false);
    term.clear();
    expect(term.el.querySelectorAll('.cmdline')).toHaveLength(0);
    await term.replayAll();
    expect(term.el.querySelectorAll('.cmdline').length).toBeGreaterThan(10);
  });

  it('devtools panes reflect the defect state', () => {
    const store = createStore();
    const dt = createDevtools({ store });
    expect(dt.console.textContent).toContain('TypeError');
    store.set({ defect: 'fixed' });
    expect(dt.console.textContent).toContain('No console errors');
    expect(dt.lighthouse.textContent).toContain('100');
  });

  it('code review approves and shows resolved threads', () => {
    const store = createStore();
    const cr = createCodeReview({ store });
    expect(cr.textContent).toContain('Review required');
    cr.querySelector('.chip--ok').click();
    expect(store.get().review).toBe('approved');
    expect(cr.querySelector('.dl.add')).toBeTruthy();
    expect(cr.querySelector('.dl.del')).toBeTruthy();
    cr.querySelectorAll('.cr-toggle .chip')[1].click();
    expect(cr.querySelector('.cr-split')).toBeTruthy();
  });

  it('test dashboard labels results as simulated and shows failures', () => {
    const store = createStore();
    const tc = createTestCoverage({ store });
    expect(tc.textContent).toContain('No test run');
    store.set({ scenario: 'failure', checks: { ...store.get().checks, test: true } });
    expect(tc.textContent).toContain('SIMULATED');
    expect(tc.textContent).toContain('aria-expanded');
  });

  it('release panel shows the decision', () => {
    const store = createStore();
    const rel = createRelease({ store });
    expect(rel.querySelector('[data-testid=release-decision]').textContent).toBe('NO-GO');
  });

  it('jenkins renders ten stages in order with parallel branches', () => {
    const store = createStore();
    const pipe = createPipeline(store);
    const jk = createJenkins({ store, pipeline: pipe, getTestsTab() {} });
    document.body.append(jk.panel.el);
    const ids = [...jk.panel.el.querySelectorAll('[data-node]')].map((n) => n.dataset.node);
    expect(ids).toEqual([
      'start',
      'build',
      'archive-api',
      'archive-ui',
      'ss-api',
      'ss-db',
      'ss-ui',
      'staging-deploy',
      'uat',
      'ps-api',
      'ps-db',
      'ps-ui',
      'approval',
      'prod-deploy',
      'end',
    ]);
    expect(jk.panel.el.querySelector('button.jk-btn--ok').disabled).toBe(true);
    jk.selectTab('Tests');
  });
});
