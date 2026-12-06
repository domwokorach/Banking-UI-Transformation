import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  icon,
  headerHTML,
  bannerHTML,
  initBanner,
  sidebarHTML,
  productsHTML,
  footerHTML,
  renderChrome,
  initDisclosures,
  initAccordions,
  initFooterCollapse,
  initTabs,
} from '../../src/js/components/chrome.js';
import { readData, installMatchMedia } from '../support/unit-helpers.js';
import { readState, writeState } from '../../src/js/utils/demo.js';

const parse = (html) => {
  const t = document.createElement('div');
  t.innerHTML = html;
  return t;
};

describe('icon', () => {
  it('references the sprite symbol and hides itself from assistive tech', () => {
    const svg = parse(icon('search')).querySelector('svg');
    expect(svg.getAttribute('class')).toBe('icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('use').getAttribute('href')).toBe('assets/icons/sprite.svg#i-search');
  });
  it('accepts a custom class', () => {
    expect(parse(icon('plus', 'icon big')).querySelector('svg').getAttribute('class')).toBe('icon big');
  });
});

describe('headerHTML', () => {
  it('marks only the active navigation link as the current page', () => {
    const el = parse(headerHTML('accounts'));
    const current = el.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe('Your accounts');
    expect(parse(headerHTML('profile')).querySelector('[aria-current]')).toBeNull();
  });
  it('renders pages without a destination as demonstration links', () => {
    const demoLinks = [...parse(headerHTML()).querySelectorAll('.primary-nav [data-demo]')].map((a) => a.dataset.demo);
    expect(demoLinks).toEqual(['Your profile', 'Your add ons', 'Help & support']);
  });
  it('escapes the customer name', () => {
    expect(parse(headerHTML('accounts', '<i>x</i>')).querySelector('.customer-name').innerHTML).toBe('&lt;i&gt;x&lt;/i&gt;');
  });
  it('exposes the controls the navigation module wires up', () => {
    const el = parse(headerHTML());
    for (const sel of [
      '[data-menu-toggle]',
      '[data-dropdown-toggle]',
      '[data-search-toggle]',
      '[data-search-form]',
      '[data-exit-demo]',
      '[data-unread]',
    ]) {
      expect(el.querySelector(sel), sel).not.toBeNull();
    }
  });
});

describe('banner', () => {
  const { banner } = readData('notifications');

  it('renders the message and both actions', () => {
    const el = parse(bannerHTML(banner));
    expect(el.querySelector('.banner__message').textContent).toContain('overdraft limit');
    expect(el.querySelector('[data-banner-primary]').textContent).toBe('Apply now');
    expect(el.querySelectorAll('[data-banner-dismiss]')).toHaveLength(2);
  });

  it('shows a toast for the primary action', () => {
    const root = document.createElement('div');
    document.body.append(root);
    initBanner(root, { banner });
    root.querySelector('[data-banner-primary]').click();
    expect(document.querySelector('.toast').textContent).toBe(banner.primary.result);
  });

  it.each(['.btn--secondary-light', '.banner__dismiss'])('dismisses via %s, persists it and moves focus to main', (selector) => {
    document.body.innerHTML = '<main id="main" tabindex="-1"></main><div id="mount"></div>';
    const root = document.getElementById('mount');
    initBanner(root, { banner });
    root.querySelector(selector).click();
    expect(root.innerHTML).toBe('');
    expect(readState().bannerDismissed).toBe(true);
    expect(document.activeElement).toBe(document.getElementById('main'));
  });

  it('does not render when it was dismissed earlier in the session', () => {
    writeState({ ...readState(), bannerDismissed: true });
    const root = document.createElement('div');
    root.innerHTML = 'stale';
    initBanner(root, { banner });
    expect(root.innerHTML).toBe('');
  });

  it('ignores clicks outside its buttons', () => {
    const root = document.createElement('div');
    initBanner(root, { banner });
    root.querySelector('.banner__message').click();
    expect(root.querySelector('.banner')).not.toBeNull();
  });
});

describe('sidebarHTML', () => {
  const cards = readData('accounts').sidebar;
  it('renders a labelled section per card with a collapsed extra panel', () => {
    const el = parse(sidebarHTML(cards));
    expect(el.querySelectorAll('.sidebar-card')).toHaveLength(cards.length);
    for (const c of cards) {
      const btn = el.querySelector(`[aria-controls="sc-${c.id}-extra"]`);
      expect(btn.getAttribute('aria-expanded')).toBe('false');
      expect(el.querySelector(`#sc-${c.id}-extra`).hidden).toBe(true);
    }
  });
  it('includes the optional value and trail only when present', () => {
    const el = parse(
      sidebarHTML([
        { id: 'a', icon: 'x', title: 'T', lead: 'Lead ', value: '£5', trail: ' left', extra: 'E' },
        { id: 'b', icon: 'x', title: 'U', lead: 'L', extra: 'E' },
      ]),
    );
    const [a, b] = el.querySelectorAll('.sidebar-card__lead');
    expect(a.querySelector('.sidebar-card__value').textContent).toBe('£5');
    expect(a.textContent).toBe('Lead £5 left');
    expect(b.querySelector('.sidebar-card__value')).toBeNull();
  });
});

describe('products and footer', () => {
  it('renders the four product columns, each with demonstration links', () => {
    const el = parse(productsHTML());
    expect(el.querySelectorAll('.products__col')).toHaveLength(4);
    expect(el.querySelectorAll('.products__col a[data-demo]').length).toBeGreaterThanOrEqual(12);
  });
  it('renders four footer columns and the demonstration disclaimer', () => {
    const el = parse(footerHTML());
    expect(el.querySelectorAll('[data-footer-toggle]')).toHaveLength(4);
    expect(el.querySelector('.copyright').textContent).toContain('Demonstration only.');
    expect(el.querySelector('[data-back-to-top]').hidden).toBe(true);
  });
});

describe('renderChrome', () => {
  it('fills known mount points, passes data-active, and ignores unknown ones', () => {
    document.body.innerHTML =
      '<div data-mount="header" data-active="profile"></div><div data-mount="products"></div><div data-mount="footer"></div><div data-mount="banner">keep</div>';
    renderChrome();
    expect(document.querySelector('.site-header')).not.toBeNull();
    expect(document.querySelector('.products__grid')).not.toBeNull();
    expect(document.querySelector('.site-footer')).not.toBeNull();
    expect(document.querySelector('[aria-current="page"]')).toBeNull();
    expect(document.querySelector('[data-mount="banner"]').textContent).toBe('keep');
  });
});

describe('initDisclosures', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<button id="b" aria-expanded="false" aria-controls="p" data-disclosure><span id="inner">x</span></button><p id="p" hidden></p><button id="orphan" aria-controls="missing" data-disclosure></button><span id="other"></span>';
    initDisclosures();
  });
  it('toggles the controlled panel and aria-expanded, including from a child element', () => {
    document.getElementById('inner').click();
    expect(document.getElementById('p').hidden).toBe(false);
    expect(document.getElementById('b').getAttribute('aria-expanded')).toBe('true');
    document.getElementById('b').click();
    expect(document.getElementById('p').hidden).toBe(true);
    expect(document.getElementById('b').getAttribute('aria-expanded')).toBe('false');
  });
  it('ignores buttons whose panel is missing and clicks elsewhere', () => {
    expect(() => document.getElementById('orphan').click()).not.toThrow();
    document.getElementById('other').click();
    expect(document.getElementById('p').hidden).toBe(true);
  });
});

describe('initAccordions', () => {
  it('toggles each trigger independently', () => {
    document.body.innerHTML =
      '<button class="accordion__trigger" id="t1" aria-expanded="false" aria-controls="a1"></button><div id="a1" hidden></div><button class="accordion__trigger" id="t2" aria-expanded="false" aria-controls="a2"></button><div id="a2" hidden></div>';
    initAccordions();
    document.getElementById('t1').click();
    document.getElementById('t2').click();
    expect(document.getElementById('a1').hidden).toBe(false);
    expect(document.getElementById('a2').hidden).toBe(false);
    document.getElementById('t1').click();
    expect(document.getElementById('a1').hidden).toBe(true);
    expect(document.getElementById('a2').hidden).toBe(false);
  });
});

describe('initFooterCollapse', () => {
  const markup = '<button data-footer-toggle aria-expanded="true" aria-controls="l0"></button><ul id="l0"></ul>';

  it('keeps the columns open and the toggles disabled on wider screens', () => {
    installMatchMedia(false);
    document.body.innerHTML = markup;
    initFooterCollapse();
    const btn = document.querySelector('[data-footer-toggle]');
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('l0').hidden).toBe(false);
  });

  it('collapses on phones, toggles on click, and reacts to viewport changes', () => {
    const mq = installMatchMedia(true);
    document.body.innerHTML = markup;
    initFooterCollapse();
    const btn = document.querySelector('[data-footer-toggle]');
    const list = document.getElementById('l0');
    expect(btn.disabled).toBe(false);
    expect(list.hidden).toBe(true);
    btn.click();
    expect(list.hidden).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    btn.click();
    expect(list.hidden).toBe(true);
    mq.fire(false);
    expect(list.hidden).toBe(false);
    expect(btn.disabled).toBe(true);
  });
});

describe('initTabs', () => {
  let root;
  let onChange;
  const tabs = () => [...root.querySelectorAll('[role=tab]')];
  const key = (el, k) => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e;
  };

  beforeEach(() => {
    document.body.innerHTML = `<div id="root">
      <button role="tab" id="t0" aria-selected="true" aria-controls="p0"></button>
      <button role="tab" id="t1" aria-selected="false" tabindex="-1" aria-controls="p1"></button>
      <button role="tab" id="t2" aria-selected="false" tabindex="-1" aria-controls="p2"></button>
    </div><div id="p0"></div><div id="p1" hidden></div><div id="p2" hidden></div>`;
    root = document.getElementById('root');
    onChange = vi.fn();
    root.addEventListener('tabchange', onChange);
    initTabs(root);
  });

  it('selects a tab on click, updating aria, tab order and panels', () => {
    tabs()[1].click();
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
    expect(document.getElementById('p0').hidden).toBe(true);
    expect(document.getElementById('p1').hidden).toBe(false);
    expect(onChange.mock.calls[0][0].detail).toBe('t1');
  });

  it('moves with arrow keys, wraps around, and focuses the new tab', () => {
    expect(key(tabs()[0], 'ArrowRight').defaultPrevented).toBe(true);
    expect(document.activeElement.id).toBe('t1');
    key(tabs()[1], 'ArrowLeft');
    key(tabs()[0], 'ArrowLeft');
    expect(document.activeElement.id).toBe('t2');
    key(tabs()[2], 'ArrowRight');
    expect(document.activeElement.id).toBe('t0');
  });

  it('supports Home and End', () => {
    key(tabs()[0], 'End');
    expect(document.activeElement.id).toBe('t2');
    key(tabs()[2], 'Home');
    expect(document.activeElement.id).toBe('t0');
  });

  it('leaves other keys alone', () => {
    expect(key(tabs()[0], 'a').defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});
