// Demonstration state, data loading, toasts and the simulated payment / transfer dialog.
// Nothing here talks to a payment service: balances are changed locally for the current browser session only.
const STATE_KEY = 'meridian-demo-state';
const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const money = (n) => (n < 0 ? '-' : '') + gbp.format(Math.abs(n));
export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- session state ---------- */
const emptyState = () => ({ bannerDismissed: false, accounts: {}, transactions: {} });

export function readState() {
  try {
    return { ...emptyState(), ...(JSON.parse(sessionStorage.getItem(STATE_KEY)) || {}) };
  } catch (err) {
    return emptyState();
  }
}
export function writeState(state) {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (err) {
    /* storage unavailable: state lives for this page only */
  }
}
export function resetState() {
  try {
    sessionStorage.removeItem(STATE_KEY);
  } catch (err) {
    /* ignore */
  }
}

/* ---------- data ---------- */
const cache = new Map();
export function loadJSON(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(`data/${name}.json`).then((res) => {
        if (!res.ok) throw new Error(`Could not load ${name}.json (${res.status})`);
        return res.json();
      }),
    );
  }
  return cache.get(name);
}

/** Accounts merged with any simulated changes made in this session. */
export async function loadAccounts() {
  const data = await loadJSON('accounts');
  const state = readState();
  return {
    ...data,
    accounts: data.accounts.map((a) => ({ ...a, ...(state.accounts[a.id] || {}) })),
  };
}

/* ---------- toast ---------- */
let toastTimer;
export function showToast(message) {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'toast-region';
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  region.innerHTML = '';
  const toast = document.createElement('p');
  toast.className = 'toast';
  toast.textContent = message;
  region.append(toast);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    region.innerHTML = '';
  }, 5000);
}

/** Links to pages that are not part of the demonstration explain themselves instead of 404ing. */
export function initDemoLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-demo]');
    if (!link) return;
    event.preventDefault();
    const label = link.dataset.demo || link.textContent.trim();
    showToast(`Demonstration only: "${label}" is not part of this demo.`);
  });
}

/* ---------- simulated payment / transfer ---------- */
const PAYEES = ['Harbour Coffee Roasters', 'Britannia Gas PLC', 'Fitzroy Leisure Club', 'Thames Water Services'];

function ensureDialog() {
  let dialog = document.getElementById('demo-dialog');
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'demo-dialog';
  dialog.className = 'demo-dialog';
  dialog.setAttribute('aria-labelledby', 'demo-dialog-title');
  document.body.append(dialog);
  return dialog;
}

/**
 * Opens the simulated payment/transfer dialog.
 * @param {'payment'|'transfer'} kind
 * @param {object} account  the account the action was started from
 * @param {object[]} accounts all accounts (with session overrides applied)
 * @param {Function} onDone called after balances change
 */
export function openMoneyDialog(kind, account, accounts, onDone) {
  const dialog = ensureDialog();
  const isCard = account.type === 'credit';
  const others = accounts.filter((a) => a.id !== account.id);
  // Paying a credit card is a payment from the current account; otherwise payments go to a fictional payee.
  const source = isCard ? accounts.find((a) => a.type === 'current') : account;
  const destinations =
    kind === 'transfer'
      ? others.map((a) => ({ value: `acct:${a.id}`, label: `${a.name} (${money(a.balance)})` }))
      : isCard
        ? [{ value: `acct:${account.id}`, label: `${account.name} (${money(account.balance)})` }]
        : PAYEES.map((p) => ({ value: `payee:${p}`, label: `${p} (fictional payee)` }));
  const title = isCard ? 'Pay credit card' : kind === 'transfer' ? 'Make a transfer' : 'Make a payment';
  const from = kind === 'transfer' ? account : source;

  dialog.innerHTML = `
    <form class="demo-dialog__inner" method="dialog" novalidate>
      <h2 id="demo-dialog-title">${esc(title)}</h2>
      <p class="demo-dialog__note">Demonstration only. No real money moves and nothing is sent to a bank or payment service.</p>
      <p class="field"><span class="field__label">From</span><span>${esc(from.name)}, available ${money(from.available ?? from.balance)}</span></p>
      <div class="field">
        <label class="field__label" for="demo-to">${kind === 'transfer' ? 'To account' : 'Pay to'}</label>
        <select class="field__control" id="demo-to">${destinations.map((d) => `<option value="${esc(d.value)}">${esc(d.label)}</option>`).join('')}</select>
      </div>
      <div class="field">
        <label class="field__label" for="demo-amount">Amount (£)</label>
        <input class="field__control" id="demo-amount" type="number" inputmode="decimal" min="0.01" step="0.01" autocomplete="off" aria-describedby="demo-error">
      </div>
      <p class="demo-dialog__error" id="demo-error" role="alert"></p>
      <div class="btn-group">
        <button class="btn btn--outline" type="button" data-close>Cancel</button>
        <button class="btn" type="submit">Confirm demo ${kind === 'transfer' ? 'transfer' : 'payment'}</button>
      </div>
    </form>`;

  const form = dialog.querySelector('form');
  const amountInput = dialog.querySelector('#demo-amount');
  const error = dialog.querySelector('#demo-error');
  const close = () => {
    if (dialog.open) dialog.close();
  };

  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.addEventListener(
    'click',
    (e) => {
      if (e.target === dialog) close();
    },
    { once: true },
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = Math.round(parseFloat(amountInput.value) * 100) / 100;
    const limit = from.available ?? from.balance;
    if (!Number.isFinite(amount) || amount <= 0) {
      error.textContent = 'Enter an amount greater than £0.00.';
      amountInput.focus();
      return;
    }
    if (amount > limit) {
      error.textContent = `That is more than the ${money(limit)} available in this demonstration.`;
      amountInput.focus();
      return;
    }
    const dest = dialog.querySelector('#demo-to').value;
    try {
      applyMovement(from, dest, amount, accounts);
    } catch (err) {
      error.textContent = 'Something went wrong with the demonstration. Please try again.';
      return;
    }
    close();
    showToast(`Demonstration only: ${money(amount)} ${kind === 'transfer' ? 'transferred' : 'paid'} using fictional data.`);
    onDone();
  });
  dialog.addEventListener(
    'close',
    () => {
      dialog.innerHTML = '';
    },
    { once: true },
  );
  dialog.showModal();
  amountInput.focus();
}

function applyMovement(from, dest, amount, accounts) {
  const state = readState();
  const today = new Date().toISOString().slice(0, 10);
  const change = (acct, delta, description, type) => {
    const current = accounts.find((a) => a.id === acct.id);
    const balance = Math.round((current.balance + delta) * 100) / 100;
    const available = current.available == null ? null : Math.round((current.available + delta) * 100) / 100;
    state.accounts[acct.id] = {
      balance,
      available,
      latest: { when: 'Just now', description, amount: delta },
    };
    const list = state.transactions[acct.id] || (state.transactions[acct.id] = []);
    list.unshift({
      id: `sim${Date.now()}${list.length}`,
      date: today,
      description,
      type,
      balance,
      moneyIn: delta > 0 ? delta : null,
      moneyOut: delta < 0 ? -delta : null,
      detail: 'Simulated in this demonstration. No real transaction took place.',
    });
    current.balance = balance;
    current.available = available;
  };
  const [kind, target] = [dest.slice(0, dest.indexOf(':')), dest.slice(dest.indexOf(':') + 1)];
  if (kind === 'payee') {
    change(from, -amount, target, 'DD');
  } else {
    const to = accounts.find((a) => a.id === target);
    if (!to) throw new Error('Unknown destination account');
    change(from, -amount, `Transfer to ${to.name}`, 'TFR');
    change(to, amount, `Transfer from ${from.name}`, 'TFR');
  }
  writeState(state);
}
