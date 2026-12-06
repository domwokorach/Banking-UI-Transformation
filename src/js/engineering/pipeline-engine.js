// Simulated Jenkins runner. Pure timers + store writes: it never calls a network or a real Jenkins.
import { COLUMNS } from './data/pipeline-stages.js';
import { freshNodes } from './store.js';

const CANCEL = Symbol('cancel');
const TICK = 80;

export function createPipeline(store, { speed = 1, canApprove = () => ({ ok: true }) } = {}) {
  let ctx = null; // { cancelled, paused, approval }

  const stamp = () => new Date().toISOString().slice(11, 19);
  const patch = (fn) => store.set((s) => ({ pipeline: { ...s.pipeline, ...fn(s.pipeline) } }));
  const log = (text, cls = '') => patch((p) => ({ logs: [...p.logs, { t: stamp(), text, cls }].slice(-400) }));
  const setNodes = (ids, status) => patch((p) => ({ nodes: { ...p.nodes, ...Object.fromEntries(ids.map((i) => [i, status])) } }));
  const idsOf = (col) => col.nodes.map((n) => n.id);
  const weight = (c) => Math.max(c.real, 500);
  const totalWeight = COLUMNS.reduce((a, c) => a + weight(c), 0);
  const progressAt = (i, frac) =>
    Math.min(100, Math.round(((COLUMNS.slice(0, i).reduce((a, c) => a + weight(c), 0) + weight(COLUMNS[i]) * frac) / totalWeight) * 100));

  // Advance simulated time; honours pause + cancel. onTick receives elapsed ms of *running* time.
  function advance(ms, onTick) {
    return new Promise((resolve, reject) => {
      let elapsed = 0;
      const my = ctx;
      const step = () => {
        if (my.cancelled) return reject(CANCEL);
        if (!my.paused) {
          elapsed += TICK;
          try {
            onTick?.(Math.min(elapsed, ms));
          } catch (e) {
            return reject(e);
          }
        }
        if (elapsed >= ms) return resolve();
        setTimeout(step, TICK);
      };
      step();
    });
  }

  async function runColumn(col, i) {
    const ids = idsOf(col);
    const sc = store.get().scenario;
    if (col.gate) {
      setNodes(ids, 'waiting');
      patch(() => ({ status: 'waiting', progress: progressAt(i, 0) }));
      store.set({ approval: 'requested' });
      col.logs.forEach((l) => log(l, 'warn'));
      const decision = await new Promise((resolve, reject) => {
        ctx.approval = resolve;
        ctx.rejectWait = () => reject(CANCEL);
      });
      ctx.approval = null;
      if (decision === 'approve') {
        setNodes(ids, 'success');
        store.set({ approval: 'approved' });
        log('Approved by release-manager (simulated user)', 'ok');
        patch((p) => ({ status: 'running', durations: { ...p.durations, [col.id]: 0 } }));
        return true;
      }
      setNodes(ids, 'failed');
      store.set({ approval: 'rejected' });
      log('Rejected by release-manager. Production deployment cancelled.', 'err');
      return false;
    }
    setNodes(ids, 'running');
    patch(() => ({ status: 'running' }));
    log(`── Stage: ${col.label} ──`, 'stage');
    const total = col.real / speed;
    const failAt = col.id === 'uat' && sc === 'failure' ? 0.62 : col.id === 'build' && sc === 'build-failure' ? 0.6 : null;
    let emitted = 0;
    try {
      await advance(total, (e) => {
        const frac = total ? e / total : 1;
        while (emitted < col.logs.length && frac >= (emitted + 1) / (col.logs.length + 1) - 0.001) {
          const line = col.logs[emitted++];
          log(line, /^✔|✓/.test(line) ? 'ok' : '');
        }
        patch((p) => ({ progress: progressAt(i, frac), durations: { ...p.durations, [col.id]: Math.round(col.nominal * frac) } }));
        if (failAt != null && frac >= failAt) throw new Error('stage-failed');
      });
    } catch (e) {
      if (e === CANCEL) throw e;
      // Simulated failure
      setNodes(ids, 'failed');
      log('✘ 2 tests failed in e2e (navigation toggle, 320px overflow)', 'err');
      log('ERROR: script returned exit code 1', 'err');
      return false;
    }
    while (emitted < col.logs.length) log(col.logs[emitted++]);
    const unstable = col.id === 'uat' && sc === 'warning';
    setNodes(ids, unstable ? 'warning' : 'success');
    if (unstable) log('⚠ 1 accessibility warning (DEF-118, low severity): build marked UNSTABLE', 'warn');
    if (col.id === 'archive') log('Artifacts archived; rollback snapshot available', 'ok');
    if (col.id === 'staging-deploy') store.set((s) => ({ deployed: { ...s.deployed, staging: true } }));
    if (col.id === 'prod-deploy') store.set((s) => ({ deployed: { ...s.deployed, production: true } }));
    patch((p) => ({ durations: { ...p.durations, [col.id]: col.nominal + (i % 3) }, progress: progressAt(i, 1) }));
    return true;
  }

  async function runFrom(start) {
    const mine = ctx;
    try {
      for (let i = start; i < COLUMNS.length; i++) {
        const ok = await runColumn(COLUMNS[i], i);
        if (mine.silent) return;
        if (!ok) {
          finish('failed');
          return;
        }
      }
      if (mine.silent) return;
      finish(store.get().scenario === 'warning' ? 'unstable' : 'success');
    } catch (e) {
      if (e !== CANCEL) throw e;
      if (mine.silent) return;
      patch((p) => ({
        nodes: Object.fromEntries(Object.entries(p.nodes).map(([k, v]) => [k, v === 'running' || v === 'waiting' ? 'aborted' : v])),
      }));
      finish('aborted');
    }
  }

  function finish(status) {
    patch(() => ({ status, finishedAt: Date.now() }));
    if (status === 'failed') log('Finished: FAILURE. Production deployment prevented.', 'err');
    else if (status === 'aborted') log('Aborted by user', 'warn');
    else log(`Finished: ${status.toUpperCase()}`, status === 'success' ? 'ok' : 'warn');
    if (status === 'failed' || status === 'aborted') store.set((s) => (s.approval === 'requested' ? { approval: 'none' } : {}));
  }

  const isBusy = () => ['running', 'paused', 'waiting'].includes(store.get().pipeline.status);

  const api = {
    run() {
      if (isBusy()) return;
      const s = store.get();
      ctx = { cancelled: false, paused: false };
      const build = s.pipeline.build + 1;
      store.set({
        approval: 'none',
        deployed: { staging: false, production: false },
        pipeline: {
          ...s.pipeline,
          build,
          status: 'running',
          nodes: freshNodes(),
          progress: 0,
          logs: [],
          durations: {},
          startedAt: Date.now(),
          finishedAt: null,
          commit: s.git.committed ? '7be40c1' : 'a3f19e0',
          trigger: s.git.pushed ? 'GitHub push (simulated webhook)' : 'Manual (Run Pipeline)',
        },
      });
      log(`Build #${build} queued`);
      runFrom(0);
    },
    pause() {
      if (ctx && store.get().pipeline.status === 'running') {
        ctx.paused = true;
        patch(() => ({ status: 'paused' }));
        log('Pipeline paused', 'warn');
      }
    },
    resume() {
      if (ctx && store.get().pipeline.status === 'paused') {
        ctx.paused = false;
        patch(() => ({ status: 'running' }));
        log('Pipeline resumed');
      }
    },
    cancel() {
      if (ctx && isBusy()) {
        ctx.cancelled = true;
        ctx.rejectWait?.();
        ctx.paused = false;
      }
    },
    replay() {
      const busy = isBusy();
      if (busy) api.cancel();
      setTimeout(() => api.run(), busy ? TICK * 4 : 0);
    },
    approve() {
      if (!ctx?.approval) return false;
      const verdict = canApprove();
      if (!verdict.ok) {
        log(`⛔ Approval blocked by quality gate: ${verdict.reason}`, 'err');
        return false;
      }
      ctx.approval('approve');
      return true;
    },
    reject() {
      if (!ctx?.approval) return false;
      ctx.approval('reject');
      return true;
    },
    restartFailed() {
      const p = store.get().pipeline;
      const idx = COLUMNS.findIndex((c) => c.nodes.some((n) => p.nodes[n.id] === 'failed'));
      if (p.status !== 'failed' || idx < 0) return false;
      if (COLUMNS[idx].gate) {
        log('Approval was rejected: re-run the pipeline instead', 'warn');
        return false;
      }
      log(`Restarting from stage "${COLUMNS[idx].label}" after fix commit (simulated)`, 'warn');
      store.set({ scenario: 'happy', approval: 'none' });
      ctx = { cancelled: false, paused: false };
      setNodes(idsOf(COLUMNS[idx]), 'pending');
      patch(() => ({ status: 'running', finishedAt: null }));
      runFrom(idx);
      return true;
    },
    reset() {
      if (ctx) {
        ctx.silent = true;
        ctx.cancelled = true;
        ctx.rejectWait?.();
      }
      ctx = null;
    },
    isBusy,
  };
  return api;
}
