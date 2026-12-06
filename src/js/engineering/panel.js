// Reusable workspace panel chrome: title bar + refresh / minimise / expand / fullscreen controls.
import { h, icon } from './dom.js';

export function createPanel({ id, title, subtitle = '', onRefresh, extra = [] }) {
  const body = h('div', { class: 'panel__body' });
  const btn = (label, ic, fn, cls = '') =>
    h('button', { type: 'button', class: `icon-btn ${cls}`, 'aria-label': label, title: label, onClick: fn }, icon(ic));
  const el = h('section', { class: 'panel', id: `panel-${id}`, 'data-panel': id, 'aria-label': title });
  const refresh = btn(`Refresh ${title}`, 'refresh', () => onRefresh && onRefresh());
  const min = btn(`Minimise ${title}`, 'min', () => api.toggle('min'));
  const exp = btn(`Expand ${title}`, 'expand', () => api.toggle('max'));
  const full = btn(`Fullscreen ${title}`, 'full', () =>
    document.fullscreenElement === el ? document.exitFullscreen() : el.requestFullscreen?.().catch(() => {}),
  );
  const bar = h(
    'header',
    { class: 'panel__bar' },
    h('h2', { class: 'panel__title' }, title, subtitle && h('span', { class: 'panel__sub' }, subtitle)),
    h('div', { class: 'panel__tools' }, ...extra, refresh, min, exp, full),
  );
  el.append(bar, body);
  const api = {
    el,
    body,
    bar,
    toggle(mode) {
      const cur = el.dataset.state || '';
      const next = cur === mode ? '' : mode;
      if (next) el.dataset.state = next;
      else delete el.dataset.state;
      document.dispatchEvent(new CustomEvent('panel:state'));
      min.setAttribute('aria-pressed', String(next === 'min'));
      exp.setAttribute('aria-pressed', String(next === 'max'));
    },
  };
  return api;
}
