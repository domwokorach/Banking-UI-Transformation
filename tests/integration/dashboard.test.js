import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pageBody, readData, stubFetch, flush } from '../support/unit-helpers.js';

// Runs the real dashboard page module against the real HTML shell and synthetic JSON data.
let dash;
beforeEach(async () => {
  vi.resetModules();
  document.body.innerHTML = pageBody('dashboard.html');
  document.body.dataset.page = 'dashboard';
  dash = await import('../../src/js/pages/dashboard.js');
});

const accounts = readData('accounts');

describe('accountCardHTML', () => {
  const card = (acct, opts) => {
    const t = document.createElement('div');
    t.innerHTML = dash.accountCardHTML(acct, opts);
    return t;
  };
  const [classic, esaver, platinum] = accounts.accounts;

  it('shows name, balance, available funds and the latest transaction', () => {
    const el = card(classic);
    expect(el.querySelector('.account__name').textContent).toBe('Classic account');
    expect(el.querySelector('.account__balance').textContent).toBe('Balance £830.00');
    expect(el.querySelector('.account__available strong').textContent).toBe('£768.00');
    expect(el.querySelector('.account__latest').textContent.replace(/\s+/g, ' ')).toContain('-£12.11');
    expect(el.querySelector('.account__notice--promo')).not.toBeNull();
  });

  it('omits available funds and the notice when the account has none', () => {
    const el = card(esaver);
    expect(el.querySelector('.account__available')).toBeNull();
    expect(el.querySelector('.account__notice')).toBeNull();
  });

  it('renders statements as links and other actions as data-action buttons', () => {
    const el = card(classic);
    expect(el.querySelector('a.account__action').getAttribute('href')).toBe('statement.html?account=classic');
    expect([...el.querySelectorAll('button[data-action]')].map((b) => b.dataset.action)).toEqual([
      'payment',
      'transfer',
      'info',
      'info',
      'info',
    ]);
  });

  it('swaps the statement link for an in-page jump on the statement page', () => {
    const link = card(platinum, { statementPage: true }).querySelector('a.account__action');
    expect(link.getAttribute('href')).toBe('#statement-panel');
    expect(link.getAttribute('aria-current')).toBe('true');
  });

  it('keeps "more" actions in a collapsed list controlled by the disclosure button', () => {
    const el = card(classic);
    expect(el.querySelector('#more-classic').hidden).toBe(true);
    expect(el.querySelector('[aria-controls="more-classic"]').getAttribute('aria-expanded')).toBe('false');
  });

  it('escapes untrusted text', () => {
    const el = card({ ...classic, name: '<script>x</script>', latest: { ...classic.latest, description: '<b>d</b>' } });
    expect(el.querySelector('script')).toBeNull();
    expect(el.querySelector('.account__latest b')).toBeNull();
  });
});

describe('initDashboard', () => {
  it('renders one card per account from accounts.json', async () => {
    stubFetch();
    await dash.initDashboard();
    const names = [...document.querySelectorAll('#account-stack .account__name')].map((n) => n.textContent);
    expect(names).toEqual(accounts.accounts.map((a) => a.name));
  });

  it('shows an alert when the data cannot be loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubFetch({ accounts: { ok: false, status: 500 } });
    await dash.initDashboard();
    expect(document.querySelector('#account-stack [role=alert]').textContent).toContain('could not be loaded');
  });

  it('shows an informational toast for actions that are not part of the demo', async () => {
    stubFetch();
    await dash.initDashboard();
    document.querySelector('[data-action="info"]').click();
    await flush();
    expect(document.querySelector('.toast').textContent).toMatch(/^Demonstration only: ".+" is not part of this demo\.$/);
  });

  it('opens the payment dialog and re-renders the balance after a confirmed payment', async () => {
    stubFetch();
    await dash.initDashboard();
    document.querySelector('[data-action="payment"][data-account="classic"]').click();
    await flush();
    const dialog = document.getElementById('demo-dialog');
    expect(dialog.open).toBe(true);
    dialog.querySelector('#demo-amount').value = '30';
    dialog.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    const classic = document.querySelector('[data-account-id="classic"]');
    expect(classic.querySelector('.account__balance').textContent).toBe('Balance £800.00');
    expect(classic.querySelector('.account__latest').textContent).toContain('Just now');
  });

  it('opens the transfer dialog for transfer actions', async () => {
    stubFetch();
    await dash.initDashboard();
    document.querySelector('[data-action="transfer"][data-account="esaver"]').click();
    await flush();
    expect(document.querySelector('#demo-dialog h2').textContent).toBe('Make a transfer');
  });

  it('ignores clicks that are not on an action', async () => {
    stubFetch();
    await dash.initDashboard();
    document.querySelector('.account__name').click();
    await flush();
    expect(document.getElementById('demo-dialog')).toBeNull();
  });
});

describe('initSidebar', () => {
  it('renders the sidebar cards from the data file', async () => {
    stubFetch();
    await dash.initSidebar();
    expect(document.querySelectorAll('[data-mount="sidebar"] .sidebar-card')).toHaveLength(accounts.sidebar.length);
  });

  it('leaves the prerendered markup untouched when loading fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.querySelector('[data-mount="sidebar"]').innerHTML = 'prerendered';
    stubFetch({ accounts: { ok: false, status: 500 } });
    await dash.initSidebar();
    expect(document.querySelector('[data-mount="sidebar"]').innerHTML).toBe('prerendered');
  });

  it('does nothing on a page without a sidebar mount', async () => {
    document.body.innerHTML = '';
    const fetchMock = stubFetch();
    await dash.initSidebar();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
