// Account overview: account cards (rendered from accounts.json) and sidebar cards.
import { icon, sidebarHTML } from '../components/chrome.js';
import { esc, money, loadAccounts, openMoneyDialog, showToast } from '../utils/demo.js';

function actionHTML(a, accountId) {
  const label = esc(a.label);
  if (a.action === 'statement') {
    return `<a class="account__action" href="statement.html?account=${accountId}">${label}<span class="visually-hidden"> for ${esc(accountId)}</span></a>`;
  }
  return `<button class="account__action" type="button" data-action="${esc(a.action)}" data-account="${esc(accountId)}" data-label="${label}">${label}</button>`;
}

/** Reusable account card. `statementPage` swaps the "View statement" link for an in-page jump. */
export function accountCardHTML(acct, { statementPage = false } = {}) {
  const latest = acct.latest;
  const notice = acct.notice ? `<p class="account__notice account__notice--${esc(acct.notice.tone)}">${acct.notice.html}</p>` : '';
  const actions = acct.actions
    .map(
      (a) =>
        `<li>${
          statementPage && a.action === 'statement'
            ? `<a class="account__action" href="#statement-panel" aria-current="true">${esc(a.label)}</a>`
            : actionHTML(a, acct.id)
        }</li>`,
    )
    .join('');
  const more = acct.more
    .map(
      (a) =>
        `<li><button class="account__action" type="button" data-action="${esc(a.action)}" data-account="${esc(acct.id)}" data-label="${esc(a.label)}">${esc(a.label)}</button></li>`,
    )
    .join('');
  return `
  <article class="account" data-account-id="${esc(acct.id)}" aria-labelledby="acc-${esc(acct.id)}-name">
    ${notice}
    <div class="account__card">
      <div class="account__summary">
        <h3 class="account__name" id="acc-${esc(acct.id)}-name">${esc(acct.name)}</h3>
        <p class="account__balance"><span class="visually-hidden">Balance </span>${money(acct.balance)}</p>
        ${acct.available != null ? `<p class="account__available">Available funds: <strong>${money(acct.available)}</strong></p>` : ''}
        <p class="account__latest">
          <span>Latest:</span> <strong>${esc(latest.when)}</strong> <span>${esc(latest.description)}</span>
          <span class="amount">${money(latest.amount)}</span>
        </p>
      </div>
      <ul class="account__actions">
        ${actions}
        <li class="account__more-row">
          <button class="account__more-btn" type="button" aria-expanded="false" aria-controls="more-${esc(acct.id)}" data-disclosure>
            <span class="account__more-label">Show more<span class="visually-hidden"> actions for ${esc(acct.name)}</span></span>
            <span class="account__more-caret">${icon('caret-down')}</span>
          </button>
        </li>
      </ul>
      <ul class="account__more" id="more-${esc(acct.id)}" hidden>${more}</ul>
    </div>
  </article>`;
}

/** Wires simulated payment / transfer / info buttons inside `root`. */
export function initAccountActions(root, getAccounts, refresh) {
  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const { action, account: id, label } = btn.dataset;
    const { accounts } = await getAccounts();
    const account = accounts.find((a) => a.id === id);
    if (action === 'payment' || action === 'transfer') {
      openMoneyDialog(action, account, accounts, refresh);
    } else {
      showToast(`Demonstration only: "${label}" is not part of this demo.`);
    }
  });
}

export async function initDashboard() {
  const stack = document.getElementById('account-stack');
  const render = async () => {
    try {
      const { accounts } = await loadAccounts();
      stack.innerHTML = accounts.map((a) => accountCardHTML(a)).join('');
    } catch (err) {
      console.warn(err);
      stack.innerHTML =
        '<p class="account-stack__error" role="alert">The demonstration data could not be loaded. Serve this folder over HTTP (for example <code>npm start</code>) rather than opening the file directly.</p>';
    }
  };
  // Re-render keeps expanded "show more" panels closed; acceptable after a completed action.
  await render();
  initAccountActions(stack, loadAccounts, render);
}

export async function initSidebar() {
  const mount = document.querySelector('[data-mount="sidebar"]');
  if (!mount) return;
  try {
    const { sidebar } = await loadAccounts();
    mount.innerHTML = sidebarHTML(sidebar);
  } catch (err) {
    console.warn(err);
  }
}
