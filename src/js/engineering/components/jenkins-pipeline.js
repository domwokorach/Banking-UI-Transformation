// Column 3: simulated Jenkins pipeline view (green header, grey connectors, circular stage nodes).
import { COLUMNS, STATUS_LABEL } from '../data/pipeline-stages.js';
import { h, s, icon, clear, fmtDur } from '../dom.js';
import { createPanel } from '../panel.js';
import { buildResults, totals } from '../data/demo-test-results.js';
import { DIFF_FILES } from '../data/terminal-commands.js';
import { decide, computeGates } from '../release-gates.js';

const GEO = { colW: 104, padX: 46, rowGap: 58, cy: 86, r: 15, rSmall: 9, height: 196, elbow: 14 };
const width = () => GEO.padX * 2 + (COLUMNS.length - 1) * GEO.colW;
const colX = (i) => GEO.padX + i * GEO.colW;
const nodeY = (col, k) => GEO.cy + (k - (col.nodes.length - 1) / 2) * GEO.rowGap;
const radius = (col) => (col.terminal ? GEO.rSmall : GEO.r);

const GLYPH = {
  success: 'M-6 0l4 4 8-8',
  failed: 'M-5-5l10 10M5-5l-10 10',
  warning: 'M0-7v8M0 5v.5',
  waiting: 'M-4-6v12M4-6v12',
  aborted: 'M-6 0h12',
};

function wrapLabel(text) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 11 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function elbowIn(x1, y1, x2, y2) {
  // horizontal → vertical arriving at (x2,y2)
  const r = Math.min(GEO.elbow, Math.abs(y2 - y1));
  if (y1 === y2) return `M${x1} ${y1}H${x2}`;
  const d = y2 > y1 ? 1 : -1;
  return `M${x1} ${y1}H${x2 - r}Q${x2} ${y1} ${x2} ${y1 + d * r}V${y2}`;
}
function elbowOut(x1, y1, x2, y2) {
  // vertical from junction → horizontal into node
  const r = Math.min(GEO.elbow, Math.abs(y2 - y1));
  if (y1 === y2) return `M${x1} ${y1}H${x2}`;
  const d = y2 > y1 ? 1 : -1;
  return `M${x1} ${y1}V${y2 - d * r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
}

export function createJenkins({ store, pipeline, getTestsTab }) {
  const panel = createPanel({ id: 'jenkins', title: 'Jenkins CI/CD', subtitle: 'simulated', onRefresh: () => render(store.get()) });
  const root = panel.body;
  root.classList.add('jk');

  // ── Header & tabs ──
  const crumb = h('span', { class: 'jk-crumb' });
  const header = h(
    'div',
    { class: 'jk-header' },
    h('span', { class: 'jk-logo', 'aria-hidden': 'true' }, 'J'),
    h('span', { class: 'jk-brand' }, 'Jenkins'),
    crumb,
  );
  const tabNames = ['Pipeline', 'Changes', 'Tests', 'Artifacts'];
  const tabBtns = tabNames.map((n, i) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `jk-tab-${n}`,
        'aria-selected': String(i === 0),
        'aria-controls': `jk-pane-${n}`,
        onClick: () => selectTab(n),
        onKeydown: (e) => {
          const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
          if (j == null) return;
          const t = tabBtns[(j + 4) % 4];
          t.focus();
          t.click();
        },
      },
      n,
    ),
  );
  const tabs = h('div', { class: 'jk-tabs', role: 'tablist', 'aria-label': 'Jenkins views' }, ...tabBtns);
  const panes = Object.fromEntries(
    tabNames.map((n) => [
      n,
      h('div', { class: 'jk-pane', role: 'tabpanel', id: `jk-pane-${n}`, 'aria-labelledby': `jk-tab-${n}`, hidden: n !== 'Pipeline' }),
    ]),
  );
  function selectTab(n) {
    tabBtns.forEach((b) => b.setAttribute('aria-selected', String(b.id === `jk-tab-${n}`)));
    Object.entries(panes).forEach(([k, el]) => {
      el.hidden = k !== n;
    });
  }

  // ── Build info ──
  const info = h('dl', { class: 'jk-info' });
  const refreshBtn = h(
    'button',
    { type: 'button', class: 'jk-refresh', 'aria-label': 'Refresh build status', onClick: () => render(store.get()) },
    icon('refresh'),
    ' Refresh',
  );
  const progress = h(
    'div',
    { class: 'jk-progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Pipeline progress' },
    h('span', { class: 'jk-progress__bar' }),
    h('span', { class: 'jk-progress__txt' }),
  );

  // ── Controls ──
  const btn = (label, ic, fn, cls = '') =>
    h('button', { type: 'button', class: `jk-btn ${cls}`, onClick: fn }, icon(ic), h('span', {}, label));
  const b = {
    run: btn('Run Pipeline', 'play', () => pipeline.run(), 'jk-btn--primary'),
    pause: btn('Pause Pipeline', 'pause', () => pipeline.pause()),
    resume: btn('Resume Pipeline', 'play', () => pipeline.resume()),
    replay: btn('Replay Pipeline', 'replay', () => pipeline.replay()),
    restart: btn('Restart Failed Stage', 'refresh', () => pipeline.restartFailed()),
    cancel: btn('Cancel Build', 'stop', () => pipeline.cancel(), 'jk-btn--danger'),
    approve: btn('Approve Deployment', 'check', () => pipeline.approve(), 'jk-btn--ok'),
    reject: btn('Reject Deployment', 'x', () => pipeline.reject(), 'jk-btn--danger'),
    reset: btn('Reset Demo', 'trash', () => document.dispatchEvent(new CustomEvent('workspace:reset'))),
  };
  const controls = h('div', { class: 'jk-controls', role: 'toolbar', 'aria-label': 'Pipeline controls' }, ...Object.values(b));
  const gateNote = h('p', { class: 'jk-gatenote', role: 'status' });

  // ── Graph ──
  const svg = s('svg', {
    class: 'jk-graph',
    viewBox: `0 0 ${width()} ${GEO.height}`,
    width: width(),
    height: GEO.height,
    role: 'group',
    'aria-label': 'Pipeline stages',
  });
  const nodeEls = {};
  const pathEls = [];
  buildGraph();
  function buildGraph() {
    const defs = s('defs');
    svg.append(defs);
    const gPaths = s('g', { class: 'jk-paths' });
    const gNodes = s('g', { class: 'jk-nodes' });
    COLUMNS.forEach((col, i) => {
      if (i === COLUMNS.length - 1) return;
      const nxt = COLUMNS[i + 1];
      const xa = colX(i) + radius(col);
      const xb = colX(i + 1) - radius(nxt);
      const multi = col.nodes.length > 1 || nxt.nodes.length > 1;
      const xm = (xa + xb) / 2;
      const segs = [];
      if (!multi) segs.push(`M${xa} ${GEO.cy}H${xb}`);
      else {
        col.nodes.forEach((_, k) => segs.push(elbowIn(xa, nodeY(col, k), xm, GEO.cy)));
        nxt.nodes.forEach((_, k) => segs.push(elbowOut(xm, GEO.cy, xb, nodeY(nxt, k))));
      }
      segs.forEach((d, idx) => {
        const base = s('path', { d, class: 'jk-path' });
        const fill = s('path', { d, class: 'jk-path jk-path--fill', pathLength: 1 });
        gPaths.append(base, fill);
        const fromCol = multi && idx >= col.nodes.length ? nxt : col; // fill colour follows the *source* of the segment
        pathEls.push({ el: fill, col: i, seg: idx, fromCol, toNext: multi && idx >= col.nodes.length });
      });
    });
    COLUMNS.forEach((col, i) =>
      col.nodes.forEach((n, k) => {
        const r = radius(col);
        const x = colX(i);
        const y = nodeY(col, k);
        const g = s('g', {
          class: 'jk-node',
          'data-node': n.id,
          'data-status': 'pending',
          transform: `translate(${x} ${y})`,
          role: 'img',
          'aria-label': `${n.label}: Pending`,
        });
        const title = s('title', {}, `${n.label}: Pending`);
        const ring = s('circle', { class: 'jk-node__ring', r: r + 5 });
        const circ = s('circle', { class: 'jk-node__c', r });
        const spin = s('circle', { class: 'jk-node__spin', r: r - 3 });
        const glyph = s('path', { class: 'jk-node__glyph', d: GLYPH.success, transform: col.terminal ? 'scale(.55)' : '' });
        g.append(title, ring, circ, spin, glyph);
        const lines = wrapLabel(n.label);
        const lab = s(
          'text',
          { class: 'jk-label', x: 0, y: r + 16, 'text-anchor': 'middle' },
          ...lines.map((ln, li) => s('tspan', { x: 0, dy: li ? 12 : 0 }, ln)),
        );
        g.append(lab);
        gNodes.append(g);
        nodeEls[n.id] = { g, title, glyph, spin, col: i };
      }),
    );
    svg.append(gPaths, gNodes);
  }
  const graphWrap = h('div', { class: 'jk-graphwrap', tabindex: '0', role: 'region', 'aria-label': 'Pipeline graph (scrollable)' }, svg);

  const stageTbl = h('table', { class: 'jk-stages' }, h('caption', { class: 'visually-hidden' }, 'Stage durations'));
  const logBox = h('pre', { class: 'jk-log', tabindex: '0', role: 'log', 'aria-label': 'Console output (simulated)', 'aria-live': 'off' });
  const logWrap = h('div', {}, h('h3', { class: 'jk-h3' }, 'Console output ', h('span', { class: 'tag' }, 'simulated')), logBox);

  panes.Pipeline.append(graphWrap, controls, gateNote, h('h3', { class: 'jk-h3' }, 'Stage durations'), stageTbl, logWrap);

  root.append(header, tabs, info, progress, refreshBtn, ...Object.values(panes));

  function colStatus(col, st) {
    const v = col.nodes.map((n) => st.pipeline.nodes[n.id]);
    for (const k of ['failed', 'aborted', 'waiting', 'running', 'warning']) if (v.includes(k)) return k;
    return v.every((x) => x === 'success') ? 'success' : 'pending';
  }

  let lastAct = -1;
  let lastLogLen = -1;
  let lastLogFirst = null;
  function render(st) {
    const p = st.pipeline;
    crumb.textContent = `Dashboard › meridian-bank-ui › ${st.branch === 'main' ? 'main' : st.branch} › #${p.build || '–'}`;
    const label = {
      idle: 'Not started',
      running: 'In progress',
      paused: 'Paused',
      waiting: 'Awaiting approval',
      success: 'SUCCESS',
      unstable: 'UNSTABLE',
      failed: 'FAILURE',
      aborted: 'ABORTED',
    }[p.status];
    const total = Object.values(p.durations).reduce((a, x) => a + x, 0);
    clear(info).append(
      ...[
        ['Build', p.build ? `#${p.build}` : '–'],
        ['Status', h('span', { class: `jk-badge jk-badge--${p.status}`, 'data-testid': 'build-status' }, label)],
        ['Duration', total ? fmtDur(total) : '–'],
        ['Trigger', p.trigger],
        ['Branch', st.branch],
        ['Commit', p.build ? p.commit : '–'],
      ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]),
    );
    progress.setAttribute('aria-valuenow', p.progress);
    progress.firstChild.style.width = `${p.progress}%`;
    progress.lastChild.textContent = `${p.progress}% · ${p.status === 'idle' ? 'idle' : label.toLowerCase()}`;
    progress.dataset.status = p.status;

    // Nodes + connectors
    for (const col of COLUMNS)
      for (const n of col.nodes) {
        const st1 = p.nodes[n.id];
        const e = nodeEls[n.id];
        if (e.g.dataset.status !== st1) {
          e.g.dataset.status = st1;
          e.glyph.setAttribute('d', GLYPH[st1] || GLYPH.success);
          const text = `${n.label}: ${STATUS_LABEL[st1]}`;
          e.g.setAttribute('aria-label', text);
          e.title.textContent = text;
        }
      }
    pathEls.forEach((pe) => {
      const fromStatus = pe.toNext ? colStatus(COLUMNS[pe.col], st) : colStatus(COLUMNS[pe.col], st);
      const toStatus = colStatus(COLUMNS[pe.col + 1], st);
      const done = fromStatus === 'success' || fromStatus === 'warning';
      const state = pe.toNext ? (done ? (toStatus === 'pending' ? 'done' : 'done') : 'todo') : done ? 'done' : 'todo';
      pe.el.dataset.state = toStatus === 'failed' && done ? 'bad' : state;
    });
    const act = COLUMNS.findIndex((c) => c.nodes.some((n) => ['running', 'waiting', 'failed'].includes(p.nodes[n.id])));
    if (act >= 0 && act !== lastAct) {
      lastAct = act;
      graphWrap.scrollTo({
        left: Math.max(0, (colX(act) / width()) * graphWrap.scrollWidth - graphWrap.clientWidth / 2),
        behavior: 'smooth',
      });
    }
    // Controls enablement
    const busy = ['running', 'paused', 'waiting'].includes(p.status);
    const done = ['success', 'unstable', 'failed', 'aborted'].includes(p.status);
    const verdict = decide(computeGates(st));
    b.run.disabled = busy;
    b.pause.disabled = p.status !== 'running';
    b.resume.disabled = p.status !== 'paused';
    b.replay.disabled = p.status === 'idle';
    b.restart.disabled = p.status !== 'failed' || st.approval === 'rejected';
    b.cancel.disabled = !busy;
    b.approve.disabled = st.approval !== 'requested' || verdict.decision === 'NO-GO';
    b.reject.disabled = st.approval !== 'requested';
    b.approve.title = b.approve.disabled && st.approval === 'requested' ? `Blocked: ${verdict.reason}` : '';
    gateNote.textContent =
      st.approval === 'requested'
        ? verdict.decision === 'NO-GO'
          ? `⛔ Production deployment blocked: ${verdict.reason}`
          : `⏸ Waiting for approval. Release decision: ${verdict.decision}.`
        : p.status === 'failed'
          ? '⛔ Build failed: simulated production deployment prevented.'
          : done || busy
            ? ''
            : 'Press Run Pipeline to start a simulated build.';
    if (st.approval === 'requested' && verdict.decision === 'NO-GO') gateNote.classList.add('is-blocked');
    else gateNote.classList.remove('is-blocked');

    // Durations table
    clear(stageTbl).append(
      h(
        'thead',
        {},
        h('tr', {}, h('th', { scope: 'col' }, 'Stage'), h('th', { scope: 'col' }, 'Status'), h('th', { scope: 'col' }, 'Duration')),
      ),
      h(
        'tbody',
        {},
        ...COLUMNS.filter((c) => !c.terminal).map((c) => {
          const cs = colStatus(c, st);
          return h(
            'tr',
            {},
            h('td', {}, c.label),
            h('td', {}, h('span', { class: `jk-dot jk-dot--${cs}` }), STATUS_LABEL[cs]),
            h('td', {}, c.gate ? (cs === 'waiting' ? '…' : '–') : p.durations[c.id] != null ? fmtDur(p.durations[c.id]) : '–'),
          );
        }),
      ),
    );

    // Logs (append-only render)
    if (p.logs.length !== lastLogLen || p.logs[0] !== lastLogFirst) {
      const stick = logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 24;
      clear(logBox);
      p.logs.forEach((l) => logBox.append(h('span', { class: `ln ${l.cls}` }, `[${l.t}] ${l.text}\n`)));
      if (stick) logBox.scrollTop = logBox.scrollHeight;
      lastLogLen = p.logs.length;
      lastLogFirst = p.logs[0];
    }
    renderOtherTabs(st, p);
  }

  function renderOtherTabs(st, p) {
    const results = buildResults(st.scenario);
    const t = totals(results);
    const ran = p.nodes.build === 'success' || st.checks.test;
    clear(panes.Changes).append(
      st.git.committed
        ? h(
            'div',
            {},
            h(
              'p',
              { class: 'jk-note' },
              `Commit ${p.commit || '7be40c1'} on ${st.branch}: "fix: resolve dashboard responsive layout defects"`,
            ),
            h('ul', { class: 'jk-list' }, ...DIFF_FILES.map((f) => h('li', {}, h('code', {}, f.path)))),
          )
        : h('p', { class: 'jk-note' }, 'No changes yet. Commit and push a branch to see its changes here.'),
    );
    clear(panes.Tests).append(
      ran
        ? h(
            'div',
            {},
            h(
              'p',
              { class: 'jk-note' },
              h('span', { class: 'tag' }, 'simulated'),
              ` ${t.passed} passed · ${t.failed} failed · ${t.skipped} skipped · ${t.total} total`,
            ),
            h('button', { type: 'button', class: 'jk-btn', onClick: () => getTestsTab() }, 'Open full test report'),
          )
        : h('p', { class: 'jk-note' }, 'No test results recorded for this build yet.'),
    );
    const arch = p.nodes['archive-ui'] === 'success';
    clear(panes.Artifacts).append(
      arch
        ? h(
            'ul',
            { class: 'jk-list' },
            ...['dist/dashboard.html', 'dist/statement.html', 'dist/assets/main-3f9a1c.js', 'public/data/accounts.json'].map((f) =>
              h('li', {}, h('code', {}, f), h('span', { class: 'jk-sz' }, ' fingerprinted')),
            ),
          )
        : h('p', { class: 'jk-note' }, 'Artifacts appear after the Archive stage succeeds.'),
    );
  }

  store.subscribe(render);
  return { panel, selectTab };
}
