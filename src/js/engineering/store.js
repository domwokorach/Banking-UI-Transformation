// Shared application state for the three panels. Components subscribe; the workflow and pipeline write.
import { ALL_NODE_IDS } from './data/pipeline-stages.js';

export const freshNodes = () => Object.fromEntries(ALL_NODE_IDS.map((id) => [id, 'pending']));

export const initialState = () => ({
  scenario: 'happy', // happy | warning | failure
  step: 0, // completed workflow steps (0-19)
  defect: 'open', // open | fixed
  branch: 'main',
  git: { staged: false, committed: false, pushed: false },
  review: 'pending', // pending | changes-requested | approved
  checks: { lint: false, unit: false, test: false, e2e: false, coverage: false, build: false },
  pipeline: {
    status: 'idle',
    build: 0,
    nodes: freshNodes(),
    progress: 0,
    logs: [],
    durations: {},
    startedAt: null,
    finishedAt: null,
    commit: '7be40c1',
    trigger: 'Pending',
  },
  approval: 'none', // none | requested | approved | rejected
  deployed: { staging: false, production: false },
  devtoolsTab: 'terminal',
  banner: '',
});

export function createStore() {
  let state = initialState();
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      subs.forEach((fn) => fn(state));
    },
    reset(keep = {}) {
      state = { ...initialState(), ...keep };
      subs.forEach((fn) => fn(state));
    },
    subscribe(fn) {
      subs.add(fn);
      fn(state);
      return () => subs.delete(fn);
    },
  };
}

// Resolve when predicate(state) is true; reject if `abortIf` becomes true first.
export function waitFor(store, pred, abortIf = () => false) {
  return new Promise((resolve, reject) => {
    let done = false;
    let off = null;
    const finish = (fn, v) => {
      done = true;
      queueMicrotask(() => off && off());
      fn(v);
    };
    off = store.subscribe((s) => {
      if (done) return;
      if (pred(s)) finish(resolve, s);
      else if (abortIf(s)) finish(reject, new Error('aborted'));
    });
    if (done) queueMicrotask(() => off());
  });
}
