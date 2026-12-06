// Column 2 (Terminal tab): macOS-style animated terminal. Vanilla JS equivalent of the Aceternity
// "Terminal" component (that component is React-only; this project is vanilla JS + Vite).
// SIMULATION ONLY: commands print canned output, nothing is executed or pushed.
import { COMMANDS, SCRIPTS, E2E_FAIL_OUT, E2E_WARN_OUT } from '../data/terminal-commands.js';
import { h, reducedMotion } from '../dom.js';

const BRANCH = 'fix/dashboard-responsive-layout';

function highlightCommand(text) {
  const frag = document.createDocumentFragment();
  const re = /("[^"]*"|--?[\w-]+|[\w./:@-]+|\s+)/g;
  let first = true;
  let m;
  let idx = 0;
  while ((m = re.exec(text))) {
    const t = m[0];
    if (/^\s+$/.test(t)) {
      frag.append(t);
      continue;
    }
    let cls = 'tk-arg';
    if (first) {
      cls = 'tk-cmd';
      first = false;
    } else if (t.startsWith('"')) cls = 'tk-str';
    else if (t.startsWith('-')) cls = 'tk-flag';
    else if (t === BRANCH || t === 'origin') cls = 'tk-branch';
    else if (idx === 1) cls = 'tk-sub';
    idx++;
    frag.append(h('span', { class: cls }, t));
  }
  return frag;
}

export function createTerminal({ store, speed = 1, onCommandDone }) {
  const screen = h('div', {
    class: 'term__screen',
    tabindex: '0',
    role: 'log',
    'aria-label': 'Terminal output (simulated)',
    'aria-live': 'off',
  });
  const input = h('input', {
    class: 'term__input',
    type: 'text',
    placeholder: 'type a demo command…',
    'aria-label': 'Run a simulated command',
    autocomplete: 'off',
    spellcheck: 'false',
    list: 'term-cmds',
  });
  const datalist = h('datalist', { id: 'term-cmds' }, ...COMMANDS.map((c) => h('option', { value: c.cmd })));
  const promptSpan = () =>
    h(
      'span',
      { class: 'tk-prompt' },
      h('span', { class: 'tk-user' }, 'dev@meridian'),
      ' ',
      h('span', { class: 'tk-path' }, `~/Banking-UI`),
      h('span', { class: 'tk-gitb' }, ` (${store.get().branch})`),
      ' $ ',
    );
  const chipRow = h('div', { class: 'term__chips', role: 'group', 'aria-label': 'Demo commands' });
  let queue = Promise.resolve();
  let busy = 0;
  let cursor;
  const fast = () => reducedMotion();

  const sleep = (ms) => (fast() ? Promise.resolve() : new Promise((r) => setTimeout(r, ms / speed)));
  const scroll = () => {
    screen.scrollTop = screen.scrollHeight;
  };

  function notice() {
    screen.append(
      h('div', { class: 'ln d' }, '# Simulated terminal: commands do not run and nothing is pushed or deployed.'),
      h('div', { class: 'ln d' }, '# Use the buttons below or type a command from the list.'),
    );
  }

  function outputFor(c) {
    const sc = store.get().scenario;
    if (c.id === 'npm-e2e' && sc === 'failure') return E2E_FAIL_OUT;
    if (c.id === 'npm-e2e' && sc === 'warning') return E2E_WARN_OUT;
    return c.out;
  }

  function applyEffect(c) {
    const sc = store.get().scenario;
    const failed = c.id === 'npm-e2e' && sc === 'failure';
    store.set((s) => {
      switch (c.effect) {
        case 'branch':
          return { branch: BRANCH };
        case 'stage':
          return { git: { ...s.git, staged: true } };
        case 'commit':
          return { git: { ...s.git, committed: true } };
        case 'push':
          return { git: { ...s.git, pushed: true } };
        case 'lint':
        case 'unit':
        case 'test':
        case 'coverage':
        case 'build':
          return { checks: { ...s.checks, [c.effect]: true } };
        case 'e2e':
          return { checks: { ...s.checks, e2e: !failed, test: s.checks.test || !failed } };
        default:
          return {};
      }
    });
  }

  async function type(c) {
    const line = h('div', { class: 'ln cmdline' }, promptSpan());
    const span = h('span', { class: 'typed' });
    cursor = h('span', { class: 'cursor', 'aria-hidden': 'true' }, ' ');
    line.append(span, cursor);
    screen.append(line);
    if (fast()) span.append(highlightCommand(c.cmd));
    else
      for (let i = 1; i <= c.cmd.length; i++) {
        span.textContent = '';
        span.append(highlightCommand(c.cmd.slice(0, i)));
        scroll();
        await sleep(16 + Math.random() * 18);
      }
    cursor.remove();
    await sleep(160);
  }

  async function exec(c) {
    busy++;
    chipRow.dataset.busy = 'true';
    await type(c);
    for (const l of outputFor(c)) {
      screen.append(h('div', { class: `ln ${l.cls}` }, l.text || ' '));
      scroll();
      await sleep(l.cls === 'add' || l.cls === 'del' ? 22 : 55);
    }
    applyEffect(c);
    await sleep(120);
    busy--;
    if (!busy) delete chipRow.dataset.busy;
    onCommandDone?.(c);
  }

  const api = {
    el: null,
    run(cmdOrId) {
      const c = COMMANDS.find((x) => x.id === cmdOrId) || SCRIPTS[cmdOrId];
      if (!c) {
        queue = queue.then(async () => {
          screen.append(
            h('div', { class: 'ln cmdline' }, promptSpan(), h('span', { class: 'tk-cmd' }, String(cmdOrId).slice(0, 80))),
            h('div', { class: 'ln err' }, `command not found in this simulation: ${String(cmdOrId).slice(0, 60)}`),
          );
          scroll();
        });
        return queue;
      }
      queue = queue
        .then(() => exec(c))
        .catch((e) => {
          console.error(e);
        });
      return queue;
    },
    async sequence(ids) {
      for (const id of ids) await api.run(id);
    },
    clear() {
      screen.textContent = '';
      notice();
    },
    replay() {
      const hist = [...screen.querySelectorAll('.cmdline .typed')].map((n) => n.textContent);
      screen.textContent = '';
      notice();
      return api.sequence(hist.length ? hist : COMMANDS.slice(0, 8).map((c) => c.id));
    },
    replayAll() {
      screen.textContent = '';
      notice();
      return api.sequence(COMMANDS.map((c) => c.id));
    },
    isBusy: () => busy > 0,
  };

  const groups = [...new Set(COMMANDS.map((c) => c.group))];
  groups.forEach((g) => {
    chipRow.append(h('span', { class: 'term__group' }, g));
    COMMANDS.filter((c) => c.group === g).forEach((c) =>
      chipRow.append(
        h(
          'button',
          { type: 'button', class: 'chip', onClick: () => api.run(c.id), title: c.cmd },
          c.cmd.replace(/^npm run /, 'npm run ').replace(/ -m ".*"/, ' -m "…"'),
        ),
      ),
    );
  });

  const form = h(
    'form',
    {
      class: 'term__form',
      onSubmit: (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (v) {
          api.run(v);
          input.value = '';
        }
      },
    },
    h('label', { class: 'term__label', for: 'term-input' }, '$'),
    input,
    datalist,
    h('button', { type: 'submit', class: 'chip' }, 'Run'),
  );
  input.id = 'term-input';

  const win = h(
    'div',
    { class: 'term' },
    h(
      'div',
      { class: 'term__titlebar' },
      h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i', { class: 'r' }), h('i', { class: 'y' }), h('i', { class: 'g' })),
      h('span', { class: 'term__title' }, 'dev@meridian: ~/Banking-UI: zsh (simulated)'),
      h(
        'span',
        { class: 'term__acts' },
        h('button', { type: 'button', class: 'chip', onClick: () => api.replayAll() }, '↻ Replay all'),
        h('button', { type: 'button', class: 'chip', onClick: () => api.clear() }, 'Clear'),
      ),
    ),
    screen,
    chipRow,
    form,
  );
  api.el = win;
  notice();
  return api;
}
