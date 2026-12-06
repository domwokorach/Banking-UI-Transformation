// Tiny DOM helpers shared by components.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
export const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
export const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
export const fmtDur = (sec) => `${Math.floor(sec / 60)}m ${String(Math.round(sec % 60)).padStart(2, '0')}s`;
export const clear = (el) => {
  while (el.firstChild) el.firstChild.remove();
  return el;
};
export const icon = (name) => {
  const paths = {
    refresh: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
    expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    min: 'M5 12h14',
    full: 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5',
    back: 'M15 5l-7 7 7 7',
    fwd: 'M9 5l7 7-7 7',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
    desktop: 'M3 5h18v11H3zM8 20h8M12 16v4',
    tablet: 'M6 3h12v18H6zM11 18h2',
    mobile: 'M8 3h8v18H8zM11 18h2',
    play: 'M7 4l13 8-13 8z',
    pause: 'M7 4h4v16H7zM13 4h4v16h-4z',
    stop: 'M6 6h12v12H6z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
    replay: 'M3 12a9 9 0 1 1 3 6.7M3 20v-5h5',
    check: 'M5 12l5 5 9-10',
    x: 'M6 6l12 12M18 6L6 18',
    next: 'M5 4l10 8-10 8zM18 4v16',
  };
  const svg = s(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: 16,
      height: 16,
      'aria-hidden': 'true',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    s('path', { d: paths[name] }),
  );
  return svg;
};
