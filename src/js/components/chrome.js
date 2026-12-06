// Shared markup (header, banner, sidebar, products, footer) and reusable behaviours
// (accordions, tabs, disclosure toggles, back to top).
import { esc, readState, writeState, showToast } from '../utils/demo.js';

const icon = (name, cls = 'icon') =>
  `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="assets/icons/sprite.svg#i-${name}"></use></svg>`;
export { icon };

const demoLink = (label, cls = '') => `<a href="#" ${cls ? `class="${cls}"` : ''} data-demo="${esc(label)}">${esc(label)}</a>`;

/* ---------- Header ---------- */
const EXPLORE_LINKS = ['Current accounts', 'Savings', 'Loans, credit cards & mortgages', 'Insurance', 'Travel'];

export function headerHTML(active = 'accounts', customerName = 'Username') {
  const nav = [
    { label: 'Your profile', key: 'profile' },
    { label: 'Your accounts', key: 'accounts', href: 'dashboard.html' },
    { label: 'Your add ons', key: 'addons' },
    { label: 'Help & support', key: 'help' },
  ]
    .map(
      (n) =>
        `<li>${n.href ? `<a href="${n.href}" ${n.key === active ? 'aria-current="page"' : ''}>${n.label}</a>` : demoLink(n.label)}</li>`,
    )
    .join('');

  return `
  <header class="site-header">
    <div class="site-header__top">
      <div class="container">
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation menu" data-menu-toggle><span class="nav-toggle__bar" aria-hidden="true"></span></button>
        <a class="brand" href="dashboard.html" aria-label="Meridian Bank, fictional demonstration brand: account overview">
          <img class="brand__banner" src="assets/images/meridian-banner.svg" alt="Meridian Bank" width="2172" height="724">
        </a>
        <a class="brand-mobile" href="dashboard.html" aria-label="Meridian Bank: account overview">
          <img class="brand-mobile__logo" src="assets/images/meridian-mark.svg" alt="Meridian Bank" width="500" height="478">
        </a>
        <span class="demo-badge">${icon('flask')}<span>Demo<span class="demo-badge__long"> only</span></span></span>
        <div class="site-header__tools">
          <div class="dropdown" data-dropdown>
            <button class="header-tool header-tool--explore" type="button" aria-expanded="false" aria-controls="explore-menu" data-dropdown-toggle>
              <span class="header-tool__label">Explore Meridian</span>${icon('caret-down')}<span class="visually-hidden header-tool__sr">Explore products menu</span>
            </button>
            <ul class="dropdown__menu" id="explore-menu" hidden>
              ${EXPLORE_LINKS.map((l) => `<li>${demoLink(l)}</li>`).join('')}
            </ul>
          </div>
          <button class="header-tool" type="button" aria-expanded="false" aria-controls="search-panel" data-search-toggle>
            ${icon('search')}<span class="visually-hidden">Search the demonstration</span>
          </button>
        </div>
      </div>
    </div>
    <div class="search-panel" id="search-panel" hidden>
      <div class="container">
        <form role="search" data-search-form>
          <label class="visually-hidden" for="demo-search">Search demonstration content</label>
          <input id="demo-search" type="search" placeholder="Search pages and services, for example “statement”" autocomplete="off">
          <button class="btn btn--accent" type="submit">Search</button>
        </form>
        <div class="search-panel__results" data-search-results aria-live="polite"></div>
      </div>
    </div>
    <div class="site-header__nav">
      <div class="container">
        <p class="customer-name">${esc(customerName)}</p>
        <nav class="primary-nav" id="primary-nav" aria-label="Customer navigation"><ul>${nav}</ul></nav>
        <div class="nav-overlay" data-nav-overlay></div>
        <div class="header-actions">
          <a class="messages-link" href="#" data-demo="Messages" aria-label="Messages, 2 unread">${icon('mail')}<span class="messages-link__count" data-unread aria-hidden="true">2</span></a>
                    <a class="exit-button" href="index.html" data-exit-demo>${icon('lock')}<span>Exit demonstration</span></a>
        </div>
      </div>
    </div>
  </header>`;
}

/* ---------- Notification banner ---------- */
export function bannerHTML(n) {
  return `
  <section class="banner" aria-labelledby="banner-message" data-banner="${esc(n.id)}">
    <div class="container">
      <p class="banner__message" id="banner-message">${esc(n.message)}</p>
      <div class="banner__actions btn-group">
        <button class="btn btn--small" type="button" data-banner-primary>${esc(n.primary.label)}</button>
        <button class="btn btn--small btn--secondary-light" type="button" data-banner-dismiss>${esc(n.secondary.label)}</button>
      </div>
      <button class="banner__dismiss" type="button" data-banner-dismiss>${icon('close')}<span class="visually-hidden">Dismiss notification</span></button>
    </div>
  </section>`;
}

export function initBanner(root, notification) {
  const state = readState();
  if (state.bannerDismissed) {
    root.innerHTML = '';
    return;
  }
  root.innerHTML = bannerHTML(notification.banner);
  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-banner-primary]')) {
      showToast(notification.banner.primary.result);
    } else if (event.target.closest('[data-banner-dismiss]')) {
      const s = readState();
      s.bannerDismissed = true;
      writeState(s);
      root.innerHTML = '';
      document.getElementById('main')?.focus();
    }
  });
}

/* ---------- Sidebar information cards ---------- */
export function sidebarHTML(items) {
  return items
    .map(
      (c) => `
    <section class="sidebar-card" aria-labelledby="sc-${c.id}-title">
      ${icon(c.icon, 'icon sidebar-card__icon')}
      <h2 class="sidebar-card__title" id="sc-${c.id}-title">${esc(c.title)}</h2>
      <p class="sidebar-card__lead">${esc(c.lead)}${c.value ? `<span class="sidebar-card__value">${esc(c.value)}</span>` : ''}${c.trail ? esc(c.trail) : ''}</p>
      <p class="sidebar-card__extra" id="sc-${c.id}-extra" hidden>${esc(c.extra)}</p>
      <button class="sidebar-card__toggle" type="button" aria-expanded="false" aria-controls="sc-${c.id}-extra" data-disclosure>
        ${icon('plus', 'icon icon-plus')}${icon('minus', 'icon icon-minus')}<span class="visually-hidden">More about ${esc(c.title)}</span>
      </button>
    </section>`,
    )
    .join('');
}

/* ---------- Products and services ---------- */
const PRODUCTS = [
  {
    key: 'saving',
    heading: 'Saving',
    icon: 'isa',
    title: 'Cash ISA Saver',
    text: '1.50% tax free/AER variable on balances of £20,000 or more. This rate includes a fixed introductory bonus of 1.00% for the first 12 months from account opening. Fictional rates for demonstration.',
    links: ['Cash ISAs', 'Instant Access Accounts', 'Fixed Term Accounts'],
  },
  {
    key: 'borrowing',
    heading: 'Borrowing',
    icon: 'coins-plus',
    title: 'Flexible Loan',
    text: 'Manage your money with a wide range of borrowing options. Choose to borrow between £1,000 and £25,000 over 1 to 7 years.',
    links: ['Loans', 'Credit Cards', 'Mortgages', 'Overdraft'],
  },
  {
    key: 'daytoday',
    heading: 'Day to day',
    icon: 'coins',
    title: 'Club Meridian',
    text: 'As long as you pay £1,500 or more into your account each calendar month, we will waive the £5 Club Meridian monthly fee. If in any month you do not pay in this amount, you will need to pay the fee.',
    links: ['Current Account', 'Upgrade Current Account', 'Switch to us', 'Financial Advice'],
  },
  {
    key: 'insurance',
    heading: 'Insurance',
    icon: 'umbrella',
    title: 'Home Insurance',
    text: 'Exclusive 10% discount off the standard online price when you get a quote and buy through Internet Banking. Excludes Home Emergency and Legal Expenses Cover.',
    links: ['Home Insurance', 'Car Insurance', 'Travel Insurance'],
  },
];

export function productsHTML() {
  return `
  <div class="container">
    <h2 class="visually-hidden">Products and services</h2>
    <div class="products__grid">
      ${PRODUCTS.map(
        (p) => `
      <section class="products__col" aria-labelledby="prod-${p.key}">
        <h3 class="products__heading" id="prod-${p.key}">${p.heading}</h3>
        <div class="products__tile">
          ${icon(p.icon, 'icon products__icon')}
          <p class="products__title">${p.title}</p>
          <p class="products__text">${p.text}</p>
        </div>
        <ul class="link-list">${p.links.map((l) => `<li><a href="#" data-demo="${esc(l)}">${icon('chevron-right')}<span>${esc(l)}</span></a></li>`).join('')}</ul>
      </section>`,
      ).join('')}
    </div>
  </div>`;
}

/* ---------- Footer ---------- */
const FOOTER_COLS = [
  { title: 'Common tasks', links: [['Make a payment', 'payment'], ['Make a transfer', 'transfer'], ['Make a P2P payment']] },
  { title: 'Accounts & add ons', links: [['Save the change'], ['Money Manager'], ['Everyday offers'], ['Bill manager']] },
  {
    title: 'Products & services',
    links: [['Current accounts'], ['Savings'], ['Loans, credit cards & mortgages'], ['Investments'], ['Insurance'], ['Travel']],
  },
  {
    title: 'Help & support',
    links: [['Report lost or stolen cards'], ['Show me how to…'], ['FAQs'], ['Online forms'], ['Find a local branch'], ['Contact us']],
  },
];

export function footerHTML() {
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="footer-columns">
        ${FOOTER_COLS.map(
          (c, i) => `
        <div class="footer-col">
          <h2 class="footer-col__title"><button class="footer-col__toggle" type="button" aria-expanded="true" aria-controls="footer-list-${i}" data-footer-toggle><span>${esc(c.title)}</span>${icon('chevron-down')}</button></h2>
          <ul class="link-list footer-col__list" id="footer-list-${i}">
            ${c.links.map(([l]) => `<li><a href="#" data-demo="${esc(l)}">${icon('chevron-right')}<span>${esc(l)}</span></a></li>`).join('')}
          </ul>
        </div>`,
        ).join('')}
      </div>
      <p class="copyright"><strong>Demonstration only.</strong> &copy; Meridian Banking Group 2014. This user-interface prototype was originally created in 2014 as part of a Digital Transformation programme and is presented as a demonstration of digital banking design and functionality.</p>
      <p class="copyright copyright--continued">Meridian Bank is a fictional banking brand used exclusively for demonstration purposes. All customers, account details, balances and transactions are synthetic. No real banking services or financial transactions are provided.</p>
    </div>
  </footer>
  <a class="back-to-top back-to-top--floating" href="#top" data-back-to-top hidden>Back to top ${icon('chevron-up')}</a>`;
}

/* ---------- Mount ---------- */
export function renderChrome() {
  const mounts = { header: headerHTML, products: productsHTML, footer: footerHTML };
  document.querySelectorAll('[data-mount]').forEach((el) => {
    const fn = mounts[el.dataset.mount];
    if (fn) el.innerHTML = fn(el.dataset.active);
  });
}

/* ---------- Behaviours ---------- */
/** Buttons with data-disclosure toggle the element named by aria-controls. */
export function initDisclosures(root = document) {
  root.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-disclosure]');
    if (!btn) return;
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  });
}

/** Accordion: one open at a time is not enforced; each trigger is independent. */
export function initAccordions(root = document) {
  root.querySelectorAll('.accordion__trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
    });
  });
}

/** Footer columns collapse on phones and are always open from 768px. */
export function initFooterCollapse() {
  const mq = window.matchMedia('(max-width: 767.98px)');
  const apply = () => {
    document.querySelectorAll('[data-footer-toggle]').forEach((btn) => {
      const list = document.getElementById(btn.getAttribute('aria-controls'));
      btn.disabled = !mq.matches;
      btn.setAttribute('aria-expanded', String(!mq.matches));
      list.hidden = mq.matches;
    });
  };
  document.querySelectorAll('[data-footer-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
    });
  });
  apply();
  mq.addEventListener('change', apply);
}

/** WAI-ARIA tabs with arrow / Home / End keys. */
export function initTabs(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const select = (tab, focus = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    root.dispatchEvent(new CustomEvent('tabchange', { detail: tab.id }));
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      select(tabs[(keys[e.key] + tabs.length) % tabs.length], true);
    });
  });
}
