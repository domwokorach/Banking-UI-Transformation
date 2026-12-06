// Column 1: live preview of the real, untouched banking app in a same-origin iframe.
import { h, icon } from '../dom.js';
import { createPanel } from '../panel.js';

const PAGES = ['dashboard.html', 'statement.html', 'index.html'];
const DEVICES = {
  desktop: { w: 1280, label: 'Desktop preview' },
  tablet: { w: 768, label: 'Tablet preview' },
  mobile: { w: 375, label: 'Mobile preview' },
};
const DEFECT_CSS =
  '.site-header__top .container,.primary-nav{outline:2px dashed #d92d20!important;outline-offset:-2px}.site-header__top .container{background:rgba(217,45,32,.07)!important}';

export function createBankingPreview({ store }) {
  let device = 'desktop';
  const frame = h('iframe', {
    class: 'bank__frame',
    title: 'Meridian Bank application preview',
    src: 'dashboard.html',
    loading: 'eager',
    referrerpolicy: 'same-origin',
  });
  const stage = h('div', { class: 'bank__stage' }, frame);
  const url = h('input', { class: 'bank__url', type: 'text', value: '', 'aria-label': 'Address bar', spellcheck: 'false' });
  const defectChip = h('span', { class: 'bank__defect', role: 'status' });
  const tb = (label, ic, fn, extra = {}) =>
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onClick: fn, ...extra }, icon(ic));
  const devBtns = Object.entries(DEVICES).map(([k, d]) =>
    tb(d.label, k, () => setDevice(k), { 'data-device': k, 'aria-pressed': String(k === device) }),
  );
  const panel = createPanel({ id: 'bank', title: 'Meridian Bank', subtitle: 'live preview', onRefresh: () => reload() });

  const current = () => {
    try {
      return frame.contentWindow.location.pathname.split('/').pop() || 'dashboard.html';
    } catch {
      return 'dashboard.html';
    }
  };
  const absolute = (p) => `${location.origin}/${p}`;
  function reload() {
    try {
      frame.contentWindow.location.reload();
    } catch {
      frame.setAttribute('src', frame.getAttribute('src'));
    }
  }
  function go(raw) {
    let p = raw.trim();
    try {
      p = new URL(p, location.origin).pathname.split('/').pop();
    } catch {
      /* keep raw */
    }
    if (!PAGES.includes(p)) {
      url.value = absolute(current());
      url.classList.add('is-invalid');
      setTimeout(() => url.classList.remove('is-invalid'), 900);
      return;
    } // same-origin allow-list: also prevents recursive iframe loading
    frame.src = p;
  }
  function fit() {
    const box = stage.getBoundingClientRect();
    const w = DEVICES[device].w;
    const scale = Math.min(1, box.width / w);
    frame.style.width = `${w}px`;
    frame.style.height = `${box.height / scale}px`;
    frame.style.transform = `scale(${scale})`;
  }
  function setDevice(k) {
    device = k;
    devBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.device === k)));
    stage.dataset.device = k;
    fit();
  }
  function paintDefect(fixed) {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      const old = doc.getElementById('eng-defect-style');
      if (old) old.remove();
      if (!fixed) {
        const st = doc.createElement('style');
        st.id = 'eng-defect-style';
        st.textContent = DEFECT_CSS;
        doc.head.append(st);
      }
    } catch {
      /* cross-origin or not loaded yet */
    }
  }
  const nav = (fn) => () => {
    try {
      fn();
    } catch {
      /* ignore */
    }
  };
  const toolbar = h(
    'div',
    { class: 'bank__toolbar', role: 'toolbar', 'aria-label': 'Browser controls' },
    tb(
      'Back',
      'back',
      nav(() => frame.contentWindow.history.back()),
    ),
    tb(
      'Forward',
      'fwd',
      nav(() => frame.contentWindow.history.forward()),
    ),
    tb('Reload preview', 'refresh', reload),
    h(
      'form',
      {
        class: 'bank__urlform',
        onSubmit: (e) => {
          e.preventDefault();
          go(url.value);
        },
      },
      url,
    ),
    tb('Open in new tab', 'ext', () => window.open(absolute(current()), '_blank', 'noopener')),
    h('span', { class: 'sep', 'aria-hidden': 'true' }),
    ...devBtns,
  );
  panel.body.append(toolbar, stage, defectChip);

  frame.addEventListener('load', () => {
    url.value = absolute(current());
    paintDefect(store.get().defect === 'fixed');
    try {
      frame.contentWindow.addEventListener('pagehide', () => {});
    } catch {
      /* */
    }
  });
  new ResizeObserver(fit).observe(stage);
  let last;
  store.subscribe((s) => {
    defectChip.textContent =
      s.defect === 'fixed' ? '✔ DEF-101 resolved: layout verified' : '✖ DEF-101 open: header overflow highlighted (simulation overlay)';
    defectChip.dataset.state = s.defect;
    if (last !== s.defect) {
      last = s.defect;
      paintDefect(s.defect === 'fixed');
    }
  });
  fit();
  return { panel, reload, setDevice, go };
}
