// Entry point: assembles the three-column workspace and the 19-step guided workflow.
import { createStore, waitFor } from './store.js';
import { createPipeline } from './pipeline-engine.js';
import { canApproveFrom } from './release-gates.js';
import { createBankingPreview } from './components/banking-preview.js';
import { createTerminal } from './components/terminal.js';
import { createDevtools } from './components/devtools.js';
import { createCodeReview } from './components/code-review.js';
import { createTestCoverage } from './components/test-coverage.js';
import { createJenkins } from './components/jenkins-pipeline.js';
import { createRelease } from './components/release-assessment.js';
import { createPanel } from './panel.js';
import { h } from './dom.js';

// The workspace owns '/'; never let it render inside a frame (prevents recursive iframe loading).
if (window.self !== window.top) {
  document.body.textContent = '';
  throw new Error('Engineering workspace must not be framed.');
}

const params = new URLSearchParams(location.search);
const speed = Math.min(50, Math.max(0.25, Number(params.get('speed')) || 1));
const $ = (id) => document.getElementById(id);

const store = createStore();
const pipeline = createPipeline(store, { speed, canApprove: canApproveFrom(store) });
const workspace = $('workspace');

// ── Panels ──
const bank = createBankingPreview({ store });
const term = createTerminal({ store, speed });
const devtools = createDevtools({ store });
const review = createCodeReview({ store });
const coverage = createTestCoverage({ store });

const TABS = [
  ['terminal', 'Terminal', term.el],
  ['console', 'Console', devtools.console],
  ['elements', 'Elements', devtools.elements],
  ['network', 'Network', devtools.network],
  ['sources', 'Sources', devtools.sources],
  ['performance', 'Performance', devtools.performance],
  ['lighthouse', 'Lighthouse', devtools.lighthouse],
  ['review', 'Code Review', review],
  ['coverage', 'Test Coverage', coverage],
];
const dev = createPanel({ id: 'dev', title: 'Developer workspace', subtitle: 'simulated', onRefresh: () => term.clear() });
const tablist = h('div', { class: 'dev__tabs', role: 'tablist', 'aria-label': 'Developer tools' });
const panes = {};
function selectDevTab(id, focus = false) {
  tablist.querySelectorAll('[role=tab]').forEach((b) => {
    const on = b.dataset.tab === id;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  Object.entries(panes).forEach(([k, el]) => {
    el.hidden = k !== id;
  });
  store.set({ devtoolsTab: id });
}
TABS.forEach(([id, label, el], i) => {
  tablist.append(
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `dtab-${id}`,
        'data-tab': id,
        'aria-controls': `dpane-${id}`,
        onClick: () => selectDevTab(id),
        onKeydown: (e) => {
          const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (d) {
            e.preventDefault();
            selectDevTab(TABS[(i + d + TABS.length) % TABS.length][0], true);
          }
        },
      },
      label,
    ),
  );
  panes[id] = h('div', { class: `dev__pane dev__pane--${id}`, role: 'tabpanel', id: `dpane-${id}`, 'aria-labelledby': `dtab-${id}` }, el);
});
dev.body.append(tablist, h('div', { class: 'dev__panes' }, ...Object.values(panes)));
selectDevTab('terminal');

const jenkins = createJenkins({
  store,
  pipeline,
  getTestsTab: () => {
    selectDevTab('coverage');
    focusPanel('dev');
  },
});
jenkins.panel.body.append(createRelease({ store }));

workspace.append(
  bank.panel.el,
  h('div', {
    class: 'gutter',
    role: 'separator',
    'aria-orientation': 'vertical',
    'aria-label': 'Resize banking and developer columns',
    tabindex: '0',
    'data-g': '0',
  }),
  dev.el,
  h('div', {
    class: 'gutter',
    role: 'separator',
    'aria-orientation': 'vertical',
    'aria-label': 'Resize developer and Jenkins columns',
    tabindex: '0',
    'data-g': '1',
  }),
  jenkins.panel.el,
);

// ── Column sizing (desktop 40 / 25 / 35, resizable) ──
const fr = [40, 25, 35];
const desk = window.matchMedia('(min-width: 1200px)');
function applyCols() {
  const states = [bank.panel.el, dev.el, jenkins.panel.el].map((p) => p.dataset.state || '');
  const max = states.indexOf('max');
  if (max >= 0) workspace.dataset.focus = ['bank', 'dev', 'jenkins'][max];
  else workspace.removeAttribute('data-focus');
  if (!desk.matches) {
    workspace.style.removeProperty('--cols');
    return;
  }
  const cols = states.map((st, i) => (max >= 0 ? (i === max ? 'minmax(0,1fr)' : '0px') : st === 'min' ? '3rem' : `minmax(0,${fr[i]}fr)`));
  const gut = max >= 0 ? '0px' : '8px';
  workspace.style.setProperty('--cols', `${cols[0]} ${gut} ${cols[1]} ${gut} ${cols[2]}`);
}
document.addEventListener('panel:state', applyCols);
desk.addEventListener('change', applyCols);
workspace.querySelectorAll('.gutter').forEach((g) => {
  const i = Number(g.dataset.g);
  const move = (dFr) => {
    const a = fr[i] + dFr;
    const b = fr[i + 1] - dFr;
    if (a < 12 || b < 12) return;
    fr[i] = a;
    fr[i + 1] = b;
    applyCols();
  };
  g.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(-2);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      move(2);
    }
  });
  g.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    g.setPointerCapture(e.pointerId);
    workspace.classList.add('is-resizing');
    const total = fr.reduce((x, y) => x + y, 0);
    const px = workspace.clientWidth;
    let lastX = e.clientX;
    const onMove = (ev) => {
      move(((ev.clientX - lastX) / px) * total);
      lastX = ev.clientX;
    };
    const onUp = () => {
      g.removeEventListener('pointermove', onMove);
      g.removeEventListener('pointerup', onUp);
      workspace.classList.remove('is-resizing');
    };
    g.addEventListener('pointermove', onMove);
    g.addEventListener('pointerup', onUp);
  });
});
applyCols();

// ── Mobile tabs + hamburger ──
function focusPanel(id) {
  // bring a panel into view on mobile / tablet
  workspace.dataset.active = id;
  document.querySelectorAll('#mtabs [role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
}
document.querySelectorAll('#mtabs [role=tab]').forEach((b) => b.addEventListener('click', () => focusPanel(b.dataset.tab)));
$('burger').addEventListener('click', () => {
  const open = $('topbar').classList.toggle('is-open');
  $('burger').setAttribute('aria-expanded', String(open));
  $('burger').setAttribute('aria-label', open ? 'Close workspace menu' : 'Open workspace menu');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('topbar').classList.contains('is-open')) {
    $('burger').click();
    $('burger').focus();
  }
});

// ── Guided workflow ──
const aborted = (s) => ['failed', 'aborted'].includes(s.pipeline.status) || s.approval === 'rejected';
const nodeOk = (id) => (s) => ['success', 'warning'].includes(s.pipeline.nodes[id]);
const wait = (pred) => waitFor(store, pred, aborted);
const STEPS = [
  [
    'Identify the banking UI defect',
    async () => {
      focusPanel('bank');
      bank.setDevice('mobile');
      selectDevTab('console');
    },
  ],
  [
    'Inspect the defect with browser DevTools (simulated)',
    async () => {
      for (const t of ['elements', 'network', 'sources']) {
        selectDevTab(t);
        await pause(900);
      }
    },
  ],
  [
    'Create a Git defect branch',
    async () => {
      selectDevTab('terminal');
      focusPanel('dev');
      await term.run('git-status');
      await term.run('git-branch');
      await term.run('git-checkout');
    },
  ],
  [
    'Modify the relevant source code',
    async () => {
      await term.run('git-diff');
      selectDevTab('sources');
    },
  ],
  [
    'Review the code differences',
    async () => {
      selectDevTab('review');
      await pause(1200);
    },
  ],
  [
    'Resolve the defect',
    async () => {
      store.set({ review: 'approved', defect: 'fixed' });
      await pause(600);
    },
  ],
  [
    'Validate the updated banking UI',
    async () => {
      focusPanel('bank');
      bank.reload();
      selectDevTab('lighthouse');
      await pause(1200);
    },
  ],
  [
    'Execute automated tests',
    async () => {
      selectDevTab('terminal');
      focusPanel('dev');
      for (const c of ['npm-install', 'npm-lint', 'npm-unit', 'npm-test', 'npm-e2e', 'npm-build']) await term.run(c);
    },
  ],
  [
    'Generate the coverage report',
    async () => {
      await term.run('npm-coverage');
      selectDevTab('coverage');
      await pause(900);
    },
  ],
  [
    'Commit and push code changes',
    async () => {
      selectDevTab('terminal');
      for (const c of ['git-add', 'git-commit', 'git-log', 'git-push']) await term.run(c);
    },
  ],
  [
    'Trigger the simulated Jenkins build',
    async () => {
      focusPanel('jenkins');
      pipeline.run();
      await wait((s) => s.pipeline.status !== 'idle');
    },
  ],
  [
    'Build and archive application artifacts',
    async () => {
      await wait((s) => nodeOk('archive-api')(s) && nodeOk('archive-ui')(s));
    },
  ],
  [
    'Deploy to staging',
    async () => {
      await wait(nodeOk('staging-deploy'));
    },
  ],
  [
    'Execute UAT tests',
    async () => {
      await wait(nodeOk('uat'));
    },
  ],
  [
    'Assess release risks',
    async () => {
      await wait((s) => ['ps-api', 'ps-db', 'ps-ui'].every((k) => nodeOk(k)(s)));
      $('workspace').querySelector('.rel').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
  ],
  [
    'Request production deployment approval',
    async () => {
      await wait((s) => s.approval === 'requested');
    },
  ],
  [
    'Approve the deployment (your click is required)',
    async () => {
      setBanner('Waiting for you: press “Approve Deployment” in the Jenkins panel');
      await wait((s) => s.approval === 'approved');
      setBanner('');
    },
  ],
  [
    'Deploy to production (simulated)',
    async () => {
      await wait(nodeOk('prod-deploy'));
    },
  ],
  [
    'Complete the pipeline successfully',
    async () => {
      await wait((s) => ['success', 'unstable'].includes(s.pipeline.status));
    },
  ],
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms / speed));
let running = false;
let auto = false;
let epoch = 0;
function setBanner(t) {
  store.set({ banner: t });
}

async function runNext() {
  const idx = store.get().step;
  if (idx >= STEPS.length || running) return false;
  running = true;
  const my = epoch;
  syncUi();
  try {
    await STEPS[idx][1]();
    if (my !== epoch) return false;
    store.set({ step: idx + 1 });
    return true;
  } catch (e) {
    if (my === epoch)
      setBanner(
        `Workflow paused at step ${idx + 1}: ${aborted(store.get()) ? 'pipeline stopped. Fix the cause (e.g. “Restart Failed Stage”) then press Next step.' : e.message}`,
      );
    return false;
  } finally {
    if (my === epoch) {
      running = false;
      syncUi();
    }
  }
}
async function runAuto() {
  if (auto) {
    auto = false;
    epoch++;
    running = false;
    setBanner('Guided demo stopped');
    syncUi();
    return;
  }
  auto = true;
  setBanner('');
  syncUi();
  while (auto && store.get().step < STEPS.length) {
    if (!(await runNext())) break;
  }
  auto = false;
  syncUi();
}
function syncUi() {
  const s = store.get();
  const n = s.step;
  $('wf-auto').textContent = auto ? '■ Stop guided demo' : n >= STEPS.length ? '↻ Run guided demo again' : '▶ Run guided demo';
  $('wf-next').disabled = running || auto || n >= STEPS.length;
  $('wf-label').textContent = `Step ${Math.min(n + (running ? 1 : 0), 19)} of 19`;
  $('wf-title').textContent =
    s.banner || (n >= STEPS.length ? 'Workflow complete: pipeline finished' : `${running ? 'Running' : 'Next'}: ${STEPS[n][0]}`);
  $('wf-prog').setAttribute('aria-valuenow', n);
  $('wf-prog').firstElementChild.style.width = `${(n / 19) * 100}%`;
  $('wf-list').replaceChildren(...STEPS.map(([t], i) => h('li', { class: i < n ? 'done' : i === n && running ? 'now' : '' }, t)));
}
store.subscribe(syncUi);
$('wf-auto').addEventListener('click', () => {
  if (store.get().step >= STEPS.length && !auto) resetAll();
  runAuto();
});
$('wf-next').addEventListener('click', () => runNext());
$('wf-toggle').addEventListener('click', () => {
  const l = $('wf-list');
  l.hidden = !l.hidden;
  $('wf-toggle').setAttribute('aria-expanded', String(!l.hidden));
});
$('scenario').addEventListener('change', (e) => store.set({ scenario: e.target.value }));

function resetAll() {
  epoch++;
  auto = false;
  running = false;
  pipeline.reset();
  store.reset({ scenario: $('scenario').value });
  term.clear();
  bank.setDevice('desktop');
  bank.reload();
  selectDevTab('terminal');
  focusPanel('bank');
}
$('wf-reset').addEventListener('click', resetAll);
document.addEventListener('workspace:reset', resetAll);
window.__workspace = { store, pipeline, term }; // handy for debugging in the console
