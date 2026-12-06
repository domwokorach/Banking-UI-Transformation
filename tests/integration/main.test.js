import { describe, it, expect, vi } from 'vitest';
import { pageBody, readData, stubFetch, flush, installMatchMedia } from '../support/unit-helpers.js';

// main.js runs on import, so each scenario loads a fresh module graph against the real page shell.
async function boot(file, page, { fetchOverrides, search = '' } = {}) {
  vi.resetModules();
  history.replaceState({}, '', `/${file}${search}`);
  document.body.innerHTML = pageBody(file);
  if (page) document.body.dataset.page = page;
  installMatchMedia(false);
  Element.prototype.scrollIntoView = vi.fn();
  stubFetch(fetchOverrides);
  await import('../../src/js/main.js');
  await flush();
  await flush();
}

describe('entry page', () => {
  it('renders shared chrome and does not load any data', async () => {
    await boot('entry.html', 'entry');
    expect(document.querySelector('.site-footer, .site-header, [data-mount]')).not.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('wires demonstration links to a toast', async () => {
    await boot('entry.html', 'entry');
    const link = document.querySelector('[data-demo]');
    if (link) {
      link.click();
      expect(document.querySelector('.toast')).not.toBeNull();
    }
  });
});

describe('dashboard page', () => {
  it('renders header, banner, unread count, sidebar and accounts', async () => {
    await boot('dashboard.html', 'dashboard');
    expect(document.querySelector('.site-header')).not.toBeNull();
    expect(document.querySelector('[data-mount="banner"] .banner__message').textContent).toContain('overdraft');
    expect(document.querySelector('[data-unread]').textContent).toBe(String(readData('notifications').messages.unread));
    expect(document.querySelectorAll('.sidebar-card')).toHaveLength(readData('accounts').sidebar.length);
    expect(document.querySelectorAll('#account-stack .account')).toHaveLength(3);
  });

  it('keeps working when the notifications cannot be loaded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await boot('dashboard.html', 'dashboard', { fetchOverrides: { notifications: { ok: false, status: 500 } } });
    expect(warn).toHaveBeenCalled();
    expect(document.querySelectorAll('#account-stack .account')).toHaveLength(3);
  });

  it('works without a banner mount or unread counter', async () => {
    vi.resetModules();
    document.body.innerHTML = '<main><div id="account-stack"></div></main>';
    document.body.dataset.page = 'dashboard';
    installMatchMedia(false);
    stubFetch();
    await import('../../src/js/main.js');
    await flush();
    await flush();
    expect(document.querySelectorAll('#account-stack .account')).toHaveLength(3);
  });

  it('logs start-up failures instead of throwing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.resetModules();
    document.body.innerHTML = '<main></main>';
    document.body.dataset.page = 'dashboard'; // no #account-stack: initDashboard cannot render
    installMatchMedia(false);
    stubFetch();
    await import('../../src/js/main.js');
    await flush();
    await flush();
    expect(error).toHaveBeenCalled();
  });
});

describe('statement page', () => {
  it('starts the statement for the requested account', async () => {
    await boot('statement.html', 'statement', { search: '?account=platinum' });
    expect(document.querySelector('#statement-account .account').dataset.accountId).toBe('platinum');
    expect(document.querySelectorAll('#previous-table .txn-row').length).toBeGreaterThan(0);
  });
});
