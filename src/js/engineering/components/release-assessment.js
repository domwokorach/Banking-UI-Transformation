// Release risk assessment card (shown under the Jenkins pipeline).
import { h, clear } from '../dom.js';
import { computeGates, decide } from '../release-gates.js';

const ICON = { pass: '✔', fail: '✖', warn: '⚠', pending: '…' };

export function createRelease({ store }) {
  const root = h('section', { class: 'rel', 'aria-labelledby': 'rel-h' });
  let key = '';
  function render(s) {
    const gates = computeGates(s);
    const d = decide(gates);
    const k = JSON.stringify([gates, d.decision]);
    if (k === key) return;
    key = k;
    clear(root).append(
      h(
        'div',
        { class: 'rel-head' },
        h('h3', { id: 'rel-h' }, 'Release risk assessment'),
        h('span', { class: `rel-decision ${d.cls}`, 'data-testid': 'release-decision', role: 'status' }, d.decision),
      ),
      h('p', { class: 'rel-reason' }, d.reason),
      h(
        'ul',
        { class: 'rel-gates' },
        ...gates.map((g) =>
          h(
            'li',
            { class: g.status },
            h('span', { class: 'ic', 'aria-hidden': 'true' }, ICON[g.status]),
            h('span', { class: 'nm' }, g.label, g.mandatory ? '' : ' (outcome)'),
            h('span', { class: 'dt' }, g.detail),
            h('span', { class: 'visually-hidden' }, g.status),
          ),
        ),
      ),
      h('p', { class: 'dt-note' }, 'Simulated gates. NO-GO blocks the approval stage and any simulated production deployment.'),
    );
  }
  store.subscribe(render);
  return root;
}
