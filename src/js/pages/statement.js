// Statement page: tabs, filters, search, sorting, pagination and expandable transaction details.
import { icon, initTabs } from '../components/chrome.js';
import { accountCardHTML, initAccountActions } from './dashboard.js';
import { esc, money, loadAccounts, loadJSON, readState } from '../utils/demo.js';

const PAGE_SIZE = 12;
const TYPE_LABELS = {
  DD: 'Direct debit',
  DR: 'Debit card',
  ')))': 'Contactless',
  CR: 'Credit',
  TFR: 'Transfer',
  CPT: 'Cash machine',
  INT: 'Interest',
};
const COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
  { key: 'type', label: 'Type' },
  { key: 'in', label: 'Money in', num: true },
  { key: 'out', label: 'Money out', num: true },
  { key: 'balance', label: 'Balance', num: true },
];
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' });
const fmtDate = (iso) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
const longDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

const sortValue = (t, key) =>
  ({
    date: t.date,
    description: t.description.toLowerCase(),
    type: t.type,
    in: t.moneyIn ?? -1,
    out: t.moneyOut ?? -1,
    balance: t.balance ?? 0,
  })[key];

export function filterTransactions(list, { from, to, type, q }) {
  const needle = q.trim().toLowerCase();
  return list.filter((t) => {
    if (from && t.date < from) return false;
    if (to && t.date > to) return false;
    if (type && t.type !== type) return false;
    if (needle && !t.description.toLowerCase().includes(needle)) return false;
    return true;
  });
}

export function sortTransactions(list, { key, dir }) {
  const factor = dir === 'asc' ? 1 : -1;
  // Array.prototype.sort is stable, so equal values keep their (newest first) source order.
  return [...list].sort((a, b) => {
    const x = sortValue(a, key);
    const y = sortValue(b, key);
    return x < y ? -factor : x > y ? factor : 0;
  });
}

function tableHTML(id, caption, rows, { sortable, sort, columns, expanded }) {
  const head = columns
    .map((c) => {
      const aria = sortable && sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : sortable ? 'none' : null;
      return `<th scope="col" role="columnheader" data-col="${c.key}" class="${c.num ? 'is-num' : ''}" ${aria ? `aria-sort="${aria}"` : ''}>${
        sortable
          ? `<button class="sort-btn" type="button" data-sort="${c.key}">${c.label}${icon('caret-down')}</button>`
          : `<span class="th-static">${c.label}</span>`
      }</th>`;
    })
    .join('');
  const body = rows.length
    ? rows
        .map((t) => {
          const detailId = `${id}-detail-${t.id}`;
          const open = expanded.has(t.id);
          const cells = columns
            .map((c) => {
              const v = {
                date: '',
                description: esc(t.description),
                type: `<abbr title="${esc(TYPE_LABELS[t.type] || t.type)}">${esc(t.type)}</abbr>`,
                in: t.moneyIn ? money(t.moneyIn) : '',
                out: t.moneyOut ? money(t.moneyOut) : '',
                balance: t.balance != null ? money(t.balance) : '',
              }[c.key];
              if (c.key === 'date') {
                return `<td role="cell" data-col="date"><span class="txn-date"><button class="txn-toggle" type="button" aria-expanded="${open}" aria-controls="${detailId}" data-toggle-detail="${t.id}">${icon('caret-right')}<span class="visually-hidden">Details for ${esc(t.description)}</span></button><span>${fmtDate(t.date)}</span></span></td>`;
              }
              return `<td role="cell" data-col="${c.key}" class="${c.num ? 'is-num' : ''}">${v}</td>`;
            })
            .join('');
          return `<tr class="txn-row" role="row" data-id="${t.id}">${cells}</tr>
      <tr class="txn-detail" role="row" id="${detailId}" ${open ? '' : 'hidden'}><td role="cell" colspan="${columns.length}"><dl>
        <dt>Date</dt><dd>${longDate.format(new Date(`${t.date}T00:00:00Z`))}</dd>
        <dt>Type</dt><dd>${esc(TYPE_LABELS[t.type] || t.type)}</dd>
        <dt>Details</dt><dd>${esc(t.detail || 'No further details.')}</dd></dl></td></tr>`;
        })
        .join('')
    : `<tr class="txn-empty" role="row"><td role="cell" colspan="${columns.length}">No transactions match your search.</td></tr>`;
  return `<table class="txn-table" role="table" aria-labelledby="${id}-title"><caption class="visually-hidden">${esc(caption)}</caption><thead role="rowgroup"><tr role="row">${head}</tr></thead><tbody role="rowgroup">${body}</tbody></table>`;
}

export async function initStatement() {
  const params = new URLSearchParams(location.search);
  const accountId = ['classic', 'esaver', 'platinum'].includes(params.get('account')) ? params.get('account') : 'classic';
  const summary = document.getElementById('statement-account');
  const panelMount = document.getElementById('statement-content');

  let data;
  let accountsData;
  try {
    [data, accountsData] = await Promise.all([loadJSON('transactions'), loadAccounts()]);
  } catch (err) {
    console.warn(err);
    panelMount.innerHTML =
      '<p class="account-stack__error" role="alert">The demonstration data could not be loaded. Serve this folder over HTTP (for example <code>npm start</code>) rather than opening the file directly.</p>';
    return;
  }
  const base = data.accounts[accountId];
  const renderSummary = async () => {
    const { accounts } = await loadAccounts();
    summary.innerHTML = accountCardHTML(
      accounts.find((a) => a.id === accountId),
      { statementPage: true },
    );
  };
  await renderSummary();
  initAccountActions(summary, loadAccounts, async () => {
    await renderSummary();
    state.simulated = readState().transactions[accountId] || [];
    draw();
  });
  document.title = `${accountsData.accounts.find((a) => a.id === accountId).name} statement - Meridian Bank demo`;

  const state = {
    filters: { from: '', to: '', type: '', q: '' },
    sort: { key: 'date', dir: 'desc' },
    page: 1,
    expanded: new Set(),
    simulated: readState().transactions[accountId] || [],
  };
  const previousAll = () => [...state.simulated, ...base.previous];

  const els = {
    form: document.getElementById('filter-form'),
    status: document.getElementById('results-status'),
    upcoming: document.getElementById('upcoming-table'),
    previous: document.getElementById('previous-table'),
    pager: document.getElementById('pager'),
    ddList: document.getElementById('dd-list'),
    sortSelect: document.getElementById('sort-select'),
    sortDir: document.getElementById('sort-dir'),
  };

  const rangeError = () => state.filters.from && state.filters.to && state.filters.from > state.filters.to;

  function draw() {
    const cols = COLUMNS;
    const upCols = cols.filter((c) => ['date', 'description', 'type', 'in', 'out'].includes(c.key));
    const upcoming = filterTransactions(base.upcoming, state.filters);
    const filtered = sortTransactions(filterTransactions(previousAll(), state.filters), state.sort);
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const slice = filtered.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

    els.upcoming.innerHTML = tableHTML('upcoming', 'Upcoming transactions', upcoming, {
      sortable: false,
      sort: state.sort,
      columns: upCols,
      expanded: state.expanded,
    });
    els.previous.innerHTML = tableHTML('previous', 'Previous transactions', slice, {
      sortable: true,
      sort: state.sort,
      columns: cols,
      expanded: state.expanded,
    });
    els.sortSelect.value = state.sort.key;
    els.sortDir.textContent = state.sort.dir === 'asc' ? 'Oldest first' : 'Newest first';

    els.status.textContent = rangeError()
      ? 'The From date must be on or before the To date.'
      : `Showing ${slice.length ? (state.page - 1) * PAGE_SIZE + 1 : 0}-${(state.page - 1) * PAGE_SIZE + slice.length} of ${filtered.length} previous and ${upcoming.length} upcoming transactions.`;
    els.status.setAttribute('role', rangeError() ? 'alert' : 'status');

    els.pager.innerHTML = `
      <button class="btn btn--small" type="button" data-page="newer" ${state.page === 1 ? 'disabled' : ''}>${icon('chevron-right', 'icon icon--flip')}Newer</button>
      <span class="pager__status">Page ${state.page} of ${pages}</span>
      <button class="btn btn--small" type="button" data-page="older" ${state.page === pages ? 'disabled' : ''}>Older${icon('chevron-right')}</button>`;
  }

  /* filters */
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(els.form);
    state.filters = { from: f.get('from') || '', to: f.get('to') || '', type: f.get('type') || '', q: f.get('q') || '' };
    state.page = 1;
    draw();
  });
  els.form.addEventListener('reset', () => {
    state.filters = { from: '', to: '', type: '', q: '' };
    state.page = 1;
    setTimeout(draw);
  });

  /* sorting (header buttons on desktop, select on phones) */
  const setSort = (key) => {
    state.sort = {
      key,
      dir: state.sort.key === key && state.sort.dir === 'desc' ? 'asc' : state.sort.key === key ? 'desc' : key === 'date' ? 'desc' : 'asc',
    };
    state.page = 1;
    draw();
  };
  els.previous.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sort]');
    if (s) {
      setSort(s.dataset.sort);
      els.previous.querySelector(`[data-sort="${s.dataset.sort}"]`)?.focus();
    }
  });
  els.sortSelect.addEventListener('change', () => {
    state.sort = { key: els.sortSelect.value, dir: els.sortSelect.value === 'date' ? 'desc' : 'asc' };
    state.page = 1;
    draw();
  });
  els.sortDir.addEventListener('click', () => {
    state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
    state.page = 1;
    draw();
  });

  /* detail expansion (delegated across both tables) */
  panelMount.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toggle-detail]');
    if (!t) return;
    const id = t.dataset.toggleDetail;
    const open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', String(open));
    document.getElementById(t.getAttribute('aria-controls')).hidden = !open;
    open ? state.expanded.add(id) : state.expanded.delete(id);
  });

  /* pagination */
  els.pager.addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (!b || b.disabled) return;
    state.page += b.dataset.page === 'older' ? 1 : -1;
    draw();
    document.getElementById('previous-title').scrollIntoView({ block: 'start' });
  });

  /* direct debits and standing orders */
  els.ddList.innerHTML = base.directDebits
    .map(
      (d) => `
    <li class="dd-item"><span class="dd-item__payee">${esc(d.payee)}</span><span class="dd-item__amount">${money(d.amount)}</span>
    <span class="dd-item__meta">${esc(d.kind)} · ${esc(d.frequency)} · Reference ${esc(d.reference)} · Next payment ${fmtDate(d.next)}</span></li>`,
    )
    .join('');

  initTabs(document.getElementById('statement-tabs'));
  draw();
}
