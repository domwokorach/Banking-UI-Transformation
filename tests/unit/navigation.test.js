import { describe, it, expect, vi, beforeEach } from 'vitest';
import { headerHTML, footerHTML } from '../../src/js/components/chrome.js';
import { initNavigation } from '../../src/js/components/navigation.js';
import { installMatchMedia } from '../support/unit-helpers.js';
import { readState, writeState } from '../../src/js/utils/demo.js';

const $ = (sel) => document.querySelector(sel);
const key = (target, k, init = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};

let mobile;
beforeEach(() => {
  mobile = installMatchMedia(true);
  document.body.innerHTML = `<a class="skip-link" href="#main">Skip</a>${headerHTML()}<main id="main"></main>${footerHTML()}`;
  // jsdom performs no layout; give the header bar a measurable bottom edge.
  $('.site-header__top').getBoundingClientRect = () => ({ bottom: 56.4 });
  initNavigation();
});

describe('explore dropdown', () => {
  it('opens, focuses the first link and closes again on a second click', () => {
    const toggle = $('[data-dropdown-toggle]');
    const menu = $('#explore-menu');
    toggle.click();
    expect(menu.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(menu.querySelector('a'));
    toggle.click();
    expect(menu.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
  it('closes when a menu item is chosen', () => {
    $('[data-dropdown-toggle]').click();
    $('#explore-menu a').click();
    expect($('#explore-menu').hidden).toBe(true);
  });
  it('closes on an outside click but not on an inside click', () => {
    $('[data-dropdown-toggle]').click();
    $('.customer-name').click();
    expect($('#explore-menu').hidden).toBe(true);
    $('[data-dropdown-toggle]').click();
    $('[data-dropdown]').click();
    expect($('#explore-menu').hidden).toBe(false);
  });
  it('closes on Escape and returns focus to the toggle', () => {
    $('[data-dropdown-toggle]').click();
    key($('#explore-menu a'), 'Escape');
    expect($('#explore-menu').hidden).toBe(true);
    expect(document.activeElement).toBe($('[data-dropdown-toggle]'));
  });
  it('ignores other keys', () => {
    $('[data-dropdown-toggle]').click();
    key($('#explore-menu a'), 'ArrowDown');
    expect($('#explore-menu').hidden).toBe(false);
  });
});

describe('mobile menu', () => {
  const toggle = () => $('[data-menu-toggle]');
  const nav = () => $('#primary-nav');

  it('opens the drawer below the header bar, locks scrolling and updates the labels', () => {
    toggle().click();
    expect(nav().classList.contains('is-open')).toBe(true);
    expect($('[data-nav-overlay]').classList.contains('is-open')).toBe(true);
    expect(document.documentElement.classList.contains('nav-locked')).toBe(true);
    expect(nav().style.getPropertyValue('--drawer-top')).toBe('56px');
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().getAttribute('aria-label')).toBe('Close navigation menu');
    expect(document.activeElement).toBe(nav().querySelector('a'));
  });

  it('never positions the drawer above the viewport', () => {
    $('.site-header__top').getBoundingClientRect = () => ({ bottom: -20 });
    toggle().click();
    expect(nav().style.getPropertyValue('--drawer-top')).toBe('0px');
  });

  it('closes from the toggle, the overlay and a navigation link', () => {
    toggle().click();
    toggle().click();
    expect(nav().classList.contains('is-open')).toBe(false);
    expect(toggle().getAttribute('aria-label')).toBe('Open navigation menu');
    toggle().click();
    $('[data-nav-overlay]').click();
    expect(nav().classList.contains('is-open')).toBe(false);
    toggle().click();
    nav().querySelector('a').click();
    expect(nav().classList.contains('is-open')).toBe(false);
    expect(document.documentElement.classList.contains('nav-locked')).toBe(false);
  });

  it('keeps clicks that are not on links open', () => {
    toggle().click();
    nav().click();
    expect(nav().classList.contains('is-open')).toBe(true);
  });

  it('closes on Escape and refocuses the toggle', () => {
    toggle().click();
    key(document, 'Escape');
    expect(nav().classList.contains('is-open')).toBe(false);
    expect(document.activeElement).toBe(toggle());
  });

  it('ignores keys while closed', () => {
    const e = key(document, 'Tab');
    expect(e.defaultPrevented).toBe(false);
  });

  it('traps Tab and Shift+Tab inside the open drawer', () => {
    toggle().click();
    const links = [...nav().querySelectorAll('a[href]')];
    const last = links[links.length - 1];
    last.focus();
    expect(key(last, 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(toggle());
    expect(key(toggle(), 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    links[0].focus();
    key(links[0], 'Tab');
    expect(document.activeElement).toBe(links[1]);
    key(links[1], 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(links[0]);
  });

  it('ignores non-Tab keys while open', () => {
    toggle().click();
    expect(key(document, 'a').defaultPrevented).toBe(false);
    expect(nav().classList.contains('is-open')).toBe(true);
  });

  it('closes when the viewport grows past the mobile breakpoint', () => {
    toggle().click();
    mobile.fire(false);
    expect(nav().classList.contains('is-open')).toBe(false);
    mobile.fire(true); // already closed: nothing to do
    expect(nav().classList.contains('is-open')).toBe(false);
  });

  it('is skipped entirely when the header has no menu toggle', () => {
    document.body.innerHTML = '';
    expect(() => initNavigation()).not.toThrow();
  });
});

describe('search', () => {
  const input = () => $('#demo-search');
  const type = (value) => {
    input().value = value;
    input().dispatchEvent(new Event('input', { bubbles: true }));
  };
  const hits = () => [...document.querySelectorAll('[data-search-results] a')].map((a) => a.textContent);

  it('toggles the panel and focuses the field', () => {
    $('[data-search-toggle]').click();
    expect($('#search-panel').hidden).toBe(false);
    expect($('[data-search-toggle]').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(input());
    $('[data-search-toggle]').click();
    expect($('#search-panel').hidden).toBe(true);
  });

  it('finds pages by label or keyword, requiring every term to match', () => {
    type('statement');
    expect(hits()).toEqual(['Classic account statement', 'eSaver statement', 'Platinum credit card statement']);
    type('statement credit');
    expect(hits()).toEqual(['Platinum credit card statement']);
  });

  it('links real pages and marks demonstration-only results', () => {
    type('overview');
    expect($('[data-search-results] a').getAttribute('href')).toBe('dashboard.html');
    expect($('[data-search-results] a').hasAttribute('data-demo')).toBe(false);
    type('isa');
    expect($('[data-search-results] a').getAttribute('href')).toBe('#');
    expect($('[data-search-results] a').dataset.demo).toBe('Cash ISA Saver');
  });

  it('reports no matches, and clears the list for an empty query', () => {
    type('zzzz');
    expect($('[data-search-results]').textContent).toBe('No demonstration pages match your search.');
    type('   ');
    expect($('[data-search-results]').innerHTML).toBe('');
  });

  it('searches on submit without reloading the page', () => {
    input().value = 'transfer';
    const e = new Event('submit', { cancelable: true });
    $('[data-search-form]').dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(hits()).toEqual(['Make a transfer']);
  });

  it('closes on Escape and returns focus to the toggle', () => {
    $('[data-search-toggle]').click();
    key(input(), 'Escape');
    expect($('#search-panel').hidden).toBe(true);
    expect(document.activeElement).toBe($('[data-search-toggle]'));
  });

  it('ignores other keys', () => {
    $('[data-search-toggle]').click();
    key(input(), 'a');
    expect($('#search-panel').hidden).toBe(false);
  });

  it('is skipped when the search markup is absent', () => {
    document.body.innerHTML = '<button data-search-toggle></button>';
    expect(() => initNavigation()).not.toThrow();
  });
});

describe('back to top', () => {
  it('shows the floating link only after scrolling 600px', () => {
    const floating = $('.back-to-top--floating');
    expect(floating.hidden).toBe(true);
    window.scrollY = 700;
    window.dispatchEvent(new Event('scroll'));
    expect(floating.hidden).toBe(false);
    window.scrollY = 100;
    window.dispatchEvent(new Event('scroll'));
    expect(floating.hidden).toBe(true);
  });

  it('scrolls to the top and resets keyboard focus to the start of the page', () => {
    window.scrollTo = vi.fn();
    const e = new MouseEvent('click', { bubbles: true, cancelable: true });
    $('[data-back-to-top]').dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(document.body.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(document.body);
  });

  it('works without a floating variant and does nothing without any links', () => {
    document.body.innerHTML = '<a href="#top" data-back-to-top>Top</a>';
    expect(() => initNavigation()).not.toThrow();
    document.body.innerHTML = '';
    expect(() => initNavigation()).not.toThrow();
  });
});

describe('exit demonstration', () => {
  it('clears the simulated session state', () => {
    writeState({ ...readState(), bannerDismissed: true });
    const exit = $('[data-exit-demo]');
    exit.addEventListener('click', (e) => e.preventDefault());
    exit.click();
    expect(readState().bannerDismissed).toBe(false);
  });
});
