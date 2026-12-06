// Header navigation: mobile menu, explore dropdown, demonstration search, back to top, exit demo.
import { resetState } from '../utils/demo.js';

const SEARCH_INDEX = [
  { label: 'Account overview', href: 'dashboard.html', words: 'accounts balance overview home dashboard' },
  { label: 'Classic account statement', href: 'statement.html?account=classic', words: 'statement transactions classic current' },
  { label: 'eSaver statement', href: 'statement.html?account=esaver', words: 'statement savings esaver interest' },
  { label: 'Platinum credit card statement', href: 'statement.html?account=platinum', words: 'statement credit card platinum' },
  { label: 'Make a payment', demo: true, words: 'payment pay bill' },
  { label: 'Make a transfer', demo: true, words: 'transfer move money' },
  { label: 'Cash ISA Saver', demo: true, words: 'isa saving savings tax free' },
  { label: 'Flexible Loan', demo: true, words: 'loan borrow borrowing' },
  { label: 'Home Insurance', demo: true, words: 'insurance home cover' },
  { label: 'Money Manager', demo: true, words: 'spending budget money manager' },
];

function closeOnOutside(container, close) {
  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) close();
  });
  container.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close(true);
  });
}

function initDropdowns() {
  document.querySelectorAll('[data-dropdown]').forEach((dd) => {
    const toggle = dd.querySelector('[data-dropdown-toggle]');
    const menu = document.getElementById(toggle.getAttribute('aria-controls'));
    const close = (refocus) => {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (refocus) toggle.focus();
    };
    toggle.addEventListener('click', () => {
      const open = menu.hidden;
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) menu.querySelector('a')?.focus();
    });
    menu.addEventListener('click', () => close());
    closeOnOutside(dd, close);
  });
}

function initMenuToggle() {
  const toggle = document.querySelector('[data-menu-toggle]');
  const nav = document.getElementById('primary-nav');
  const overlay = document.querySelector('[data-nav-overlay]');
  const bar = document.querySelector('.site-header__top');
  if (!toggle || !nav) return;
  const mobile = window.matchMedia('(max-width: 767px)');
  const isOpen = () => nav.classList.contains('is-open');

  const setOpen = (open, refocus) => {
    if (open) nav.style.setProperty('--drawer-top', `${Math.max(0, Math.round(bar.getBoundingClientRect().bottom))}px`);
    nav.classList.toggle('is-open', open);
    overlay?.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('nav-locked', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    if (open) nav.querySelector('a')?.focus({ preventScroll: true });
    else if (refocus) toggle.focus();
  };

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  overlay?.addEventListener('click', () => setOpen(false));
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') {
      setOpen(false, true);
      return;
    }
    if (e.key !== 'Tab') return;
    // Keep keyboard focus inside the open drawer (links plus the close button).
    const stops = [toggle, ...nav.querySelectorAll('a[href]')];
    const i = stops.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? stops.length - 1 : i - 1) : i === stops.length - 1 ? 0 : i + 1;
    e.preventDefault();
    stops[next].focus();
  });
  mobile.addEventListener('change', () => {
    if (isOpen()) setOpen(false);
  });
}

function initSearch() {
  const toggle = document.querySelector('[data-search-toggle]');
  const panel = document.getElementById('search-panel');
  const form = document.querySelector('[data-search-form]');
  if (!toggle || !panel || !form) return;
  const input = form.querySelector('input');
  const results = document.querySelector('[data-search-results]');

  const render = (q) => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) {
      results.innerHTML = '';
      return;
    }
    const hits = SEARCH_INDEX.filter((i) => terms.every((t) => `${i.label} ${i.words}`.toLowerCase().includes(t)));
    results.innerHTML = hits.length
      ? `<ul>${hits.map((h) => `<li><a href="${h.href || '#'}" ${h.demo ? `data-demo="${h.label}"` : ''}>${h.label}</a></li>`).join('')}</ul>`
      : '<p>No demonstration pages match your search.</p>';
  };
  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    render(input.value);
  });
  input.addEventListener('input', () => render(input.value));
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });
}

function initBackToTop() {
  const links = document.querySelectorAll('[data-back-to-top]');
  if (!links.length) return;
  const floating = [...links].find((l) => l.classList.contains('back-to-top--floating'));
  const update = () => {
    if (floating) floating.hidden = window.scrollY < 600;
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
  links.forEach((l) =>
    l.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0 });
      document.querySelector('.skip-link')?.focus({ preventScroll: true });
      document.body.setAttribute('tabindex', '-1');
      document.body.focus({ preventScroll: true });
    }),
  );
}

export function initNavigation() {
  initDropdowns();
  initMenuToggle();
  initSearch();
  initBackToTop();
  document.querySelectorAll('[data-exit-demo]').forEach((a) => a.addEventListener('click', resetState));
}
