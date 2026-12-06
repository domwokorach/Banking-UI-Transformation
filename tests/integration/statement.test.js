import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pageBody, readData, stubFetch, flush } from '../support/unit-helpers.js';

const data = readData('transactions');
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const descriptions = () => $$('#previous-table .txn-row [data-col=description]').map((c) => c.textContent);

async function openStatement(account, fetchOverrides) {
  vi.resetModules();
  history.replaceState({}, '', account ? `/statement.html?account=${account}` : '/statement.html');
  document.body.innerHTML = pageBody('statement.html');
  document.body.dataset.page = 'statement';
  Element.prototype.scrollIntoView = vi.fn();
  stubFetch(fetchOverrides);
  const { initStatement } = await import('../../src/js/pages/statement.js');
  await initStatement();
}

const submitFilters = (values) => {
  for (const [name, value] of Object.entries(values)) document.querySelector(`#filter-form [name=${name}]`).value = value;
  $('#filter-form').dispatchEvent(new Event('submit', { cancelable: true }));
};

describe('account selection', () => {
  it.each([
    ['classic', 'Classic account'],
    ['esaver', 'eSaver'],
    ['platinum', 'Platinum credit card'],
  ])('loads %s and titles the document', async (id, name) => {
    await openStatement(id);
    expect(document.title).toContain(name.split(' ')[0]);
    expect($('#statement-account .account').dataset.accountId).toBe(id);
    expect($('#previous-table caption').textContent).toBe('Previous transactions');
  });

  it('defaults to the classic account for a missing or unknown id', async () => {
    await openStatement();
    expect($('#statement-account .account').dataset.accountId).toBe('classic');
    await openStatement('does-not-exist');
    expect($('#statement-account .account').dataset.accountId).toBe('classic');
  });

  it('replaces the content with an alert when the data cannot be loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await openStatement('classic', { transactions: { ok: false, status: 503 } });
    expect($('#statement-content [role=alert]').textContent).toContain('could not be loaded');
  });
});

describe('rendering', () => {
  beforeEach(() => openStatement('classic'));

  it('shows the first 12 previous transactions, newest first, with a status line', () => {
    expect($$('#previous-table .txn-row')).toHaveLength(12);
    expect(descriptions()[0]).toBe(data.accounts.classic.previous[0].description);
    expect($('#results-status').textContent).toBe('Showing 1-12 of 40 previous and 3 upcoming transactions.');
    expect($('#results-status').getAttribute('role')).toBe('status');
  });

  it('renders upcoming transactions without the balance column or sort buttons', () => {
    expect($$('#upcoming-table .txn-row')).toHaveLength(3);
    expect($$('#upcoming-table th')).toHaveLength(5);
    expect($('#upcoming-table .sort-btn')).toBeNull();
    expect($$('#previous-table th')).toHaveLength(6);
  });

  it('formats dates, money and the transaction type abbreviation', () => {
    const row = $('#previous-table .txn-row');
    expect(row.querySelector('.txn-date > span').textContent).toBe('05 Dec 26');
    expect(row.querySelector('[data-col=out]').textContent).toBe('£299.99');
    expect(row.querySelector('[data-col=in]').textContent).toBe('');
    expect(row.querySelector('abbr').title).toBe('Debit card');
  });

  it('lists direct debits and standing orders', () => {
    const items = $$('#dd-list .dd-item');
    expect(items).toHaveLength(data.accounts.classic.directDebits.length);
    expect(items[0].textContent).toContain('Reference');
  });

  it('expands and collapses transaction details and remembers them across redraws', () => {
    const toggle = $('#previous-table [data-toggle-detail]');
    const detail = document.getElementById(toggle.getAttribute('aria-controls'));
    expect(detail.hidden).toBe(true);
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(detail.hidden).toBe(false);
    $('#sort-dir').click();
    $('#sort-dir').click();
    expect(document.getElementById(detail.id).hidden).toBe(false);
    $(`[aria-controls="${detail.id}"]`).click();
    expect(document.getElementById(detail.id).hidden).toBe(true);
  });

  it('ignores clicks that are not on a detail toggle', () => {
    $('#statement-content h2').click();
    expect($$('.txn-detail:not([hidden])')).toHaveLength(0);
  });
});

describe('filtering', () => {
  beforeEach(() => openStatement('classic'));

  it('filters by search text and resets to the first page', () => {
    submitFilters({ q: 'northgate' });
    expect(descriptions().every((d) => /northgate/i.test(d))).toBe(true);
    expect($('#results-status').textContent).toMatch(/^Showing 1-\d+ of \d+ previous and \d+ upcoming/);
  });

  it('filters by transaction type', () => {
    submitFilters({ type: 'CR' });
    const expected = data.accounts.classic.previous.filter((t) => t.type === 'CR').length;
    expect($$('#previous-table .txn-row')).toHaveLength(expected);
  });

  it('filters by date range', () => {
    submitFilters({ from: '2026-12-04', to: '2026-12-05' });
    const expected = data.accounts.classic.previous.filter((t) => t.date >= '2026-12-04' && t.date <= '2026-12-05').length;
    expect($$('#previous-table .txn-row')).toHaveLength(expected);
  });

  it('shows an empty-state row and a zero range when nothing matches', () => {
    submitFilters({ q: 'zzzz-no-match' });
    expect($('#previous-table .txn-empty').textContent).toBe('No transactions match your search.');
    expect($('#results-status').textContent).toBe('Showing 0-0 of 0 previous and 0 upcoming transactions.');
    expect($('.pager__status').textContent).toBe('Page 1 of 1');
  });

  it('announces an invalid date range as an alert', () => {
    submitFilters({ from: '2026-12-05', to: '2026-12-01' });
    expect($('#results-status').textContent).toBe('The From date must be on or before the To date.');
    expect($('#results-status').getAttribute('role')).toBe('alert');
  });

  it('clears the filters on reset', async () => {
    submitFilters({ q: 'zzzz-no-match' });
    $('#filter-form').reset();
    await flush();
    expect($$('#previous-table .txn-row')).toHaveLength(12);
    expect($('#results-status').textContent).toContain('of 40 previous');
  });
});

describe('sorting', () => {
  beforeEach(() => openStatement('classic'));
  const ariaSort = (key) => $(`#previous-table th[data-col=${key}]`).getAttribute('aria-sort');

  it('marks the active column with aria-sort and the others as unsorted', () => {
    expect(ariaSort('date')).toBe('descending');
    expect(ariaSort('description')).toBe('none');
  });

  it('sorts a new column ascending first, then toggles direction, and keeps focus on the header button', () => {
    $('[data-sort=description]').click();
    expect(ariaSort('description')).toBe('ascending');
    const sorted = descriptions();
    expect(sorted).toEqual([...sorted].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1)));
    expect(document.activeElement.dataset.sort).toBe('description');
    $('[data-sort=description]').click();
    expect(ariaSort('description')).toBe('descending');
    $('[data-sort=description]').click();
    expect(ariaSort('description')).toBe('ascending');
  });

  it('starts the date column newest first, then flips it', () => {
    $('[data-sort=type]').click();
    $('[data-sort=date]').click();
    expect(ariaSort('date')).toBe('descending');
    $('[data-sort=date]').click();
    expect(ariaSort('date')).toBe('ascending');
    expect($('#sort-dir').textContent).toBe('Oldest first');
  });

  it('sorts from the phone select and the direction button', () => {
    const select = $('#sort-select');
    select.value = 'description';
    select.dispatchEvent(new Event('change'));
    expect(ariaSort('description')).toBe('ascending');
    select.value = 'date';
    select.dispatchEvent(new Event('change'));
    expect(ariaSort('date')).toBe('descending');
    $('#sort-dir').click();
    expect($('#sort-dir').textContent).toBe('Oldest first');
    expect(descriptions()[0]).toBe(data.accounts.classic.previous.at(-1).description);
  });

  it('ignores clicks in the table that are not on a sort button', () => {
    $('#previous-table .txn-row').click();
    expect(ariaSort('date')).toBe('descending');
  });
});

describe('pagination', () => {
  beforeEach(() => openStatement('classic'));
  const pager = (dir) => $(`[data-page=${dir}]`);

  it('starts on page 1 with "Newer" disabled', () => {
    expect($('.pager__status').textContent).toBe('Page 1 of 4');
    expect(pager('newer').disabled).toBe(true);
    expect(pager('older').disabled).toBe(false);
  });

  it('moves through the pages and scrolls the table heading into view', () => {
    const first = descriptions();
    pager('older').click();
    expect($('.pager__status').textContent).toBe('Page 2 of 4');
    expect(descriptions()).not.toEqual(first);
    expect($('#results-status').textContent).toContain('Showing 13-24 of 40');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    pager('newer').click();
    expect(descriptions()).toEqual(first);
  });

  it('shows the short last page and disables "Older" there', () => {
    for (let i = 0; i < 3; i++) pager('older').click();
    expect($$('#previous-table .txn-row')).toHaveLength(4);
    expect(pager('older').disabled).toBe(true);
    // Clicking a disabled button must not move the page.
    pager('older').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect($('.pager__status').textContent).toBe('Page 4 of 4');
  });

  it('returns to page 1 when the sort changes', () => {
    pager('older').click();
    $('[data-sort=description]').click();
    expect($('.pager__status').textContent).toBe('Page 1 of 4');
  });
});

describe('tabs', () => {
  it('switches between the statement and direct debit panels', async () => {
    await openStatement('classic');
    $('#tab-dd').click();
    expect($('#panel-dd').hidden).toBe(false);
    expect($('#panel-statement').hidden).toBe(true);
  });
});

describe('simulated payments', () => {
  it('adds a simulated payment to the statement and updates the account summary', async () => {
    await openStatement('classic');
    $('#statement-account [data-action="payment"]').click();
    await flush();
    const dialog = document.getElementById('demo-dialog');
    dialog.querySelector('#demo-to').value = 'payee:Britannia Gas PLC';
    dialog.querySelector('#demo-amount').value = '25.50';
    dialog.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect($('#statement-account .account__balance').textContent).toBe('Balance £804.50');
    expect(descriptions()).toContain('Britannia Gas PLC');
    expect($('#results-status').textContent).toContain('of 41 previous');
  });

  it('shows previously simulated transactions when the page is opened again', async () => {
    sessionStorage.setItem(
      'meridian-demo-state',
      JSON.stringify({
        transactions: {
          esaver: [
            { id: 'sim1', date: '2026-12-06', description: 'Simulated top-up', type: 'TFR', moneyIn: 5, moneyOut: null, balance: 5 },
          ],
        },
      }),
    );
    await openStatement('esaver');
    expect(descriptions()[0]).toBe('Simulated top-up');
  });
});
