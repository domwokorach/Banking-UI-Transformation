// Simulated browser DevTools panes (Console, Elements, Network, Sources, Performance, Lighthouse).
// These are drawings driven by shared state, NOT the browser's real DevTools.
import { h, clear } from '../dom.js';
import { DIFF_FILES } from '../data/terminal-commands.js';

const note = () =>
  h(
    'p',
    { class: 'dt-note' },
    h('strong', {}, 'SIMULATED DevTools.'),
    ' This pane is a teaching illustration. Press F12 / ⌥⌘I to open your browser’s real DevTools.',
  );
const row = (cls, ...c) => h('div', { class: `dt-row ${cls}` }, ...c);

function consolePane(fixed) {
  const msgs = fixed
    ? [
        ['info', 'navigation.js:27', '[nav] menu toggle initialised'],
        ['info', 'dashboard.js:12', '[dashboard] 3 accounts rendered'],
      ]
    : [
        ['err', 'navigation.js:24', "Uncaught TypeError: Cannot read properties of null (reading 'classList')"],
        ['err', 'navigation.js:24', '    at HTMLButtonElement.<anonymous> (navigation.js:24:38)'],
        ['warn', 'chrome.js:61', 'Accessibility: [data-menu-toggle] aria-expanded did not change after click'],
        ['warn', 'layout.js', '[Violation] Forced reflow took 54ms: header min-width 480px > viewport 375px'],
        ['info', 'dashboard.js:12', '[dashboard] 3 accounts rendered'],
      ];
  return h(
    'div',
    {},
    ...msgs.map(([k, src, t]) =>
      row(k, h('span', { class: 'dt-src' }, src), h('span', {}, `${k === 'err' ? '✖ ' : k === 'warn' ? '⚠ ' : ''}${t}`)),
    ),
    fixed && row('ok', h('span', { class: 'dt-src' }, ''), h('span', {}, '✔ No console errors or warnings')),
  );
}

function elementsPane(fixed) {
  const css = fixed
    ? [
        [
          '.site-header__top .container',
          [
            ['flex-wrap', 'wrap', 0],
            ['min-width', '0', 0],
          ],
        ],
        [
          '.primary-nav.is-open ul',
          [
            ['display', 'flex', 0],
            ['flex-direction', 'column', 0],
          ],
        ],
      ]
    : [
        [
          '.site-header__top .container',
          [
            ['flex-wrap', 'nowrap', 1],
            ['min-width', '480px', 1],
          ],
        ],
        ['.primary-nav ul', [['display', 'flex', 0]]],
      ];
  return h(
    'div',
    { class: 'dt-split' },
    h(
      'pre',
      { class: 'dt-dom' },
      `<header class="site-header">\n  <div class="site-header__top">\n    <div class="container" ${fixed ? '' : '<!-- ⚠ 480px wide -->'}>\n      <button class="nav-toggle" aria-expanded="${fixed ? 'false' : 'false (never updates)'}" data-menu-toggle>\n      <a class="brand">…</a>\n      <span class="demo-badge">…</span>\n    </div>\n  </div>\n  <nav class="primary-nav" id="primary-nav">…</nav>\n</header>`,
    ),
    h(
      'div',
      { class: 'dt-styles' },
      h('div', { class: 'dt-h' }, 'Styles'),
      ...css.map(([sel, props]) =>
        h(
          'div',
          { class: 'dt-rule' },
          h('span', { class: 'dt-sel' }, `${sel} {`),
          ...props.map(([k, v, bad]) =>
            h(
              'div',
              { class: `dt-prop ${bad ? 'bad' : ''}` },
              `${k}: ${v};`,
              bad ? h('em', {}, ' ← causes horizontal overflow at 375px') : '',
            ),
          ),
          '}',
        ),
      ),
      h('div', { class: 'dt-h' }, 'Computed (375px viewport)'),
      h('div', { class: 'dt-prop' }, fixed ? 'header scrollWidth: 375px ✔' : 'header scrollWidth: 480px ✖ (> 375px)'),
    ),
  );
}

function networkPane() {
  const reqs = [
    ['dashboard.html', 'document', 200, '9.8 kB', 42],
    ['css/variables.css', 'stylesheet', 200, '2.1 kB', 11],
    ['css/responsive.css', 'stylesheet', 200, '8.4 kB', 14],
    ['js/main.js', 'script', 200, '3.2 kB', 16],
    ['js/components/navigation.js', 'script', 200, '1.4 kB', 9],
    ['data/accounts.json', 'fetch', 200, '4.7 kB', 23],
    ['assets/images/meridian-banner.svg', 'svg', 200, '6.0 kB', 12],
    ['assets/icons/sprite.svg', 'svg', 200, '12 kB', 15],
  ];
  return h(
    'table',
    { class: 'dt-table' },
    h('thead', {}, h('tr', {}, ...['Name', 'Type', 'Status', 'Size', 'Time'].map((x) => h('th', { scope: 'col' }, x)))),
    h(
      'tbody',
      {},
      ...reqs.map((r) =>
        h('tr', {}, h('td', {}, r[0]), h('td', {}, r[1]), h('td', { class: 'ok' }, r[2]), h('td', {}, r[3]), h('td', {}, `${r[4]} ms`)),
      ),
    ),
    h('tfoot', {}, h('tr', {}, h('td', { colspan: 5 }, `${reqs.length} requests · all 2xx · no failed requests`))),
  );
}

function sourcesPane(fixed) {
  const f = DIFF_FILES[1];
  const lines = f.hunks[0].lines.filter(([k]) => (fixed ? k !== '-' : k !== '+'));
  return h(
    'div',
    {},
    h(
      'div',
      { class: 'dt-h' },
      'src/js/components/navigation.js ',
      h('span', { class: 'tag' }, fixed ? 'patched' : 'breakpoint on line 24'),
    ),
    h(
      'pre',
      { class: 'dt-code' },
      ...lines.map(([k, t], i) =>
        h(
          'div',
          { class: `cl ${!fixed && k === '-' && /nav =/.test(t) ? 'bp' : ''}` },
          h('span', { class: 'gut' }, String(22 + i)),
          t.slice(1),
        ),
      ),
    ),
  );
}

function perfPane(fixed) {
  const m = fixed
    ? [
        ['LCP', '1.3 s', 52, 'good'],
        ['CLS', '0.02', 8, 'good'],
        ['TBT', '40 ms', 12, 'good'],
        ['INP', '96 ms', 20, 'good'],
      ]
    : [
        ['LCP', '1.4 s', 56, 'good'],
        ['CLS', '0.21', 88, 'bad'],
        ['TBT', '180 ms', 55, 'warn'],
        ['INP', '210 ms', 62, 'warn'],
      ];
  return h(
    'div',
    {},
    ...m.map(([k, v, w, c]) =>
      h(
        'div',
        { class: 'dt-metric' },
        h('span', {}, k),
        h('span', { class: 'bar' }, h('i', { class: c, style: `width:${w}%` })),
        h('strong', {}, v),
      ),
    ),
    h(
      'p',
      { class: 'dt-note' },
      fixed
        ? 'Layout shift resolved: header no longer reflows when the menu toggles.'
        : 'CLS 0.21: header reflows when nav opens at <600px.',
    ),
  );
}

function lighthousePane(fixed) {
  const sc = fixed
    ? [
        ['Performance', 98],
        ['Accessibility', 100],
        ['Best Practices', 100],
        ['SEO', 100],
      ]
    : [
        ['Performance', 92],
        ['Accessibility', 86],
        ['Best Practices', 100],
        ['SEO', 100],
      ];
  return h(
    'div',
    {},
    h('div', { class: 'dt-lh' }, ...sc.map(([k, v]) => h('div', { class: `lh ${v >= 90 ? 'g' : 'o'}` }, h('b', {}, v), h('span', {}, k)))),
    !fixed &&
      h(
        'ul',
        { class: 'dt-issues' },
        h('li', {}, '✖ [aria-expanded] attribute does not reflect menu state'),
        h('li', {}, '✖ Page content wider than viewport at 375px'),
      ),
    h('p', { class: 'dt-note' }, 'Scores are illustrative, not a real Lighthouse run. Run `npm run lighthouse` for real results.'),
  );
}

export function createDevtools({ store }) {
  const panes = {
    console: h('div'),
    elements: h('div'),
    network: h('div'),
    sources: h('div'),
    performance: h('div'),
    lighthouse: h('div'),
  };
  let last = null;
  store.subscribe((s) => {
    if (last === s.defect) return;
    last = s.defect;
    const fixed = s.defect === 'fixed';
    const fill = (k, fn) => clear(panes[k]).append(note(), fn(fixed));
    fill('console', consolePane);
    fill('elements', elementsPane);
    fill('network', networkPane);
    fill('sources', sourcesPane);
    fill('performance', perfPane);
    fill('lighthouse', lighthousePane);
  });
  return panes;
}
