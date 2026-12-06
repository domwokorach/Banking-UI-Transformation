// Pull-request style code review with unified / split diff. Simulated: nothing is posted to GitHub.
import { h, clear } from '../dom.js';
import { DIFF_FILES } from '../data/terminal-commands.js';

const THREADS = [
  {
    who: 'A. Rahman',
    file: 'src/js/components/navigation.js',
    text: 'Nice: guarding the missing toggle avoids the TypeError. Could we also keep aria-label in sync?',
    resolved: 'Done: label now switches between Open/Close navigation menu.',
  },
  {
    who: 'L. Okafor',
    file: 'src/css/responsive.css',
    text: 'Please confirm 320px has no horizontal scroll. Previously min-width: 480px forced overflow.',
    resolved: 'Verified at 320/375/768 in the responsive suite.',
  },
];

export function createCodeReview({ store }) {
  let mode = 'unified';
  const root = h('div', { class: 'cr' });
  const diffEl = (f) => {
    const lines = f.hunks.flatMap((x) => [{ k: '@', t: x.head }, ...x.lines.map(([k, t]) => ({ k, t: t.slice(1) }))]);
    if (mode === 'unified')
      return h(
        'pre',
        { class: 'cr-diff' },
        ...lines.map((l) =>
          h(
            'div',
            { class: `dl ${l.k === '+' ? 'add' : l.k === '-' ? 'del' : l.k === '@' ? 'hunk' : ''}` },
            h('span', { class: 'sg' }, l.k === '@' ? '' : l.k),
            l.t,
          ),
        ),
      );
    const left = lines.filter((l) => l.k !== '+');
    const right = lines.filter((l) => l.k !== '-');
    const col = (arr, cls) =>
      h(
        'pre',
        { class: 'cr-diff cr-half' },
        ...arr.map((l) => h('div', { class: `dl ${l.k === '@' ? 'hunk' : l.k === '-' || l.k === '+' ? cls : ''}` }, l.t)),
      );
    return h(
      'div',
      { class: 'cr-split' },
      h('div', {}, h('div', { class: 'dt-h' }, 'Before'), col(left, 'del')),
      h('div', {}, h('div', { class: 'dt-h' }, 'After'), col(right, 'add')),
    );
  };
  function render(s) {
    const st = s.review;
    clear(root).append(
      h(
        'div',
        { class: 'cr-head' },
        h('h3', {}, 'PR #48 fix: resolve dashboard responsive layout defects'),
        h(
          'span',
          { class: `pill ${st}` },
          st === 'approved' ? 'Approved' : st === 'changes-requested' ? 'Changes requested' : 'Review required',
        ),
      ),
      h(
        'p',
        { class: 'dt-note' },
        h('strong', {}, 'SIMULATED review.'),
        ' Diffs are illustrative and are not applied to the real banking source files.',
      ),
      h(
        'div',
        { class: 'cr-checks' },
        ...[
          ['ESLint', s.checks.lint],
          ['Unit tests', s.checks.unit],
          ['Coverage ≥ 80%', s.checks.coverage],
          ['Build', s.checks.build],
        ].map(([k, ok]) => h('span', { class: `chk ${ok ? 'ok' : ''}` }, ok ? '✔' : '○', ' ', k)),
      ),
      h(
        'div',
        { class: 'cr-toggle', role: 'group', 'aria-label': 'Diff view' },
        ...['unified', 'split'].map((m) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              'aria-pressed': String(mode === m),
              onClick: () => {
                mode = m;
                render(store.get());
              },
            },
            m === 'unified' ? 'Unified' : 'Before / After',
          ),
        ),
      ),
      ...DIFF_FILES.map((f) => h('details', { class: 'cr-file', open: true }, h('summary', {}, h('code', {}, f.path)), diffEl(f))),
      h('h4', {}, 'Review comments'),
      ...THREADS.map((t) =>
        h(
          'div',
          { class: 'cr-thread' },
          h('b', {}, t.who),
          h('code', {}, ` ${t.file}`),
          h('p', {}, t.text),
          st === 'approved' && h('p', { class: 'resolved' }, `✔ Resolved: ${t.resolved}`),
        ),
      ),
      h(
        'div',
        { class: 'cr-actions' },
        h('button', { type: 'button', class: 'chip', onClick: () => store.set({ review: 'changes-requested' }) }, 'Request changes'),
        h('button', { type: 'button', class: 'chip chip--ok', onClick: () => store.set({ review: 'approved' }) }, 'Approve pull request'),
      ),
    );
  }
  let lastKey = '';
  store.subscribe((s) => {
    const k = `${s.review}${JSON.stringify(s.checks)}`;
    if (k !== lastKey) {
      lastKey = k;
      render(s);
    }
  });
  return root;
}
