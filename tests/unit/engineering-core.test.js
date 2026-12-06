import { describe, it, expect, vi, afterEach } from 'vitest';
import { createStore, waitFor } from '../../src/js/engineering/store.js';
import { computeGates, decide, canApproveFrom } from '../../src/js/engineering/release-gates.js';
import { createPipeline } from '../../src/js/engineering/pipeline-engine.js';
import { buildResults, totals, buildCoverage } from '../../src/js/engineering/data/demo-test-results.js';
import { COLUMNS } from '../../src/js/engineering/data/pipeline-stages.js';

const ready = (store) =>
  store.set((s) => ({
    defect: 'fixed',
    review: 'approved',
    checks: { ...s.checks, test: true },
    pipeline: {
      ...s.pipeline,
      nodes: {
        ...s.pipeline.nodes,
        build: 'success',
        'archive-api': 'success',
        'archive-ui': 'success',
        'staging-deploy': 'success',
        uat: 'success',
      },
    },
  }));

describe('store', () => {
  it('notifies subscribers, resets and resolves waitFor', async () => {
    const store = createStore();
    const seen = vi.fn();
    store.subscribe(seen);
    const p = waitFor(store, (s) => s.step === 2);
    store.set({ step: 2 });
    await expect(p).resolves.toMatchObject({ step: 2 });
    store.reset({ scenario: 'failure' });
    expect(store.get().scenario).toBe('failure');
    expect(store.get().step).toBe(0);
  });
  it('resolves immediately when the predicate already holds and rejects on abort', async () => {
    const store = createStore();
    await expect(waitFor(store, () => true)).resolves.toBeTruthy();
    await expect(
      waitFor(
        store,
        () => false,
        () => true,
      ),
    ).rejects.toThrow('aborted');
  });
});

describe('release gates', () => {
  it('is NO-GO until evidence exists and blocks approval', () => {
    const store = createStore();
    expect(decide(computeGates(store.get())).decision).toBe('NO-GO');
    expect(canApproveFrom(store)().ok).toBe(false);
  });
  it('is GO when every mandatory gate passes', () => {
    const store = createStore();
    ready(store);
    expect(decide(computeGates(store.get())).decision).toBe('GO');
    expect(canApproveFrom(store)().ok).toBe(true);
  });
  it('is CONDITIONAL GO in the warning scenario and NO-GO with failing tests', () => {
    const store = createStore();
    ready(store);
    store.set({ scenario: 'warning' });
    expect(decide(computeGates(store.get())).decision).toBe('CONDITIONAL GO');
    store.set({ scenario: 'failure' });
    expect(decide(computeGates(store.get())).decision).toBe('NO-GO');
  });
  it('reports review changes-requested and failed build as failures', () => {
    const store = createStore();
    ready(store);
    store.set((s) => ({
      review: 'changes-requested',
      pipeline: { ...s.pipeline, nodes: { ...s.pipeline.nodes, build: 'failed', uat: 'failed' } },
    }));
    const g = Object.fromEntries(computeGates(store.get()).map((x) => [x.id, x.status]));
    expect(g).toMatchObject({ review: 'fail', build: 'fail', readiness: 'fail' });
  });
});

describe('test data', () => {
  it('totals suites per scenario', () => {
    expect(totals(buildResults('happy')).failed).toBe(0);
    expect(totals(buildResults('failure')).failed).toBe(3);
    expect(buildCoverage('warning').branches).toBeLessThan(80);
  });
});

describe('pipeline engine', () => {
  afterEach(() => vi.useRealTimers());
  const drive = async (ms) => {
    for (let i = 0; i < ms / 100; i++) await vi.advanceTimersByTimeAsync(100);
  };

  it('runs to the approval gate, refuses approval when NO-GO, then completes after approval', async () => {
    vi.useFakeTimers();
    const store = createStore();
    const pipe = createPipeline(store, { speed: 50, canApprove: canApproveFrom(store) });
    pipe.run();
    await drive(4000);
    expect(store.get().pipeline.status).toBe('waiting');
    expect(pipe.approve()).toBe(false); // defect still open → blocked
    ready(store);
    store.set({ scenario: 'happy' });
    store.set((s) => ({ pipeline: { ...s.pipeline, nodes: { ...s.pipeline.nodes, 'ps-api': 'success' } } }));
    expect(pipe.approve()).toBe(true);
    await drive(3000);
    expect(store.get().pipeline.status).toBe('success');
    expect(store.get().deployed.production).toBe(true);
    expect(Object.keys(store.get().pipeline.nodes)).toHaveLength(COLUMNS.flatMap((c) => c.nodes).length);
  });

  it('fails UAT in the failure scenario, never deploys, and restarts the failed stage', async () => {
    vi.useFakeTimers();
    const store = createStore();
    store.set({ scenario: 'failure' });
    const pipe = createPipeline(store, { speed: 50 });
    pipe.run();
    await drive(4000);
    expect(store.get().pipeline.status).toBe('failed');
    expect(store.get().pipeline.nodes.uat).toBe('failed');
    expect(store.get().pipeline.nodes['prod-deploy']).toBe('pending');
    expect(pipe.restartFailed()).toBe(true);
    await drive(1500);
    expect(store.get().pipeline.nodes.uat).toBe('success');
  });

  it('pauses, resumes, cancels and rejects', async () => {
    vi.useFakeTimers();
    const store = createStore();
    const pipe = createPipeline(store, { speed: 1 });
    pipe.run();
    await drive(200);
    pipe.pause();
    expect(store.get().pipeline.status).toBe('paused');
    const prog = store.get().pipeline.progress;
    await drive(500);
    expect(store.get().pipeline.progress).toBe(prog);
    pipe.resume();
    expect(store.get().pipeline.status).toBe('running');
    pipe.cancel();
    await drive(300);
    expect(store.get().pipeline.status).toBe('aborted');
    expect(Object.values(store.get().pipeline.nodes)).not.toContain('running');
    pipe.run();
    await drive(20000);
    expect(pipe.reject()).toBe(true);
    await drive(200);
    expect(store.get().approval).toBe('rejected');
    expect(store.get().pipeline.status).toBe('failed');
  });
});
