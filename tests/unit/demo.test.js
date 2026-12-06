import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readData, stubFetch, flush } from '../support/unit-helpers.js';

// demo.js keeps a module-level fetch cache and toast timer, so each test gets a fresh copy.
let demo;
beforeEach(async () => {
  vi.resetModules();
  demo = await import('../../src/js/utils/demo.js');
});

describe('money', () => {
  it('formats GBP with thousands separators and two decimals', () => {
    expect(demo.money(1234.5)).toBe('£1,234.50');
    expect(demo.money(0)).toBe('£0.00');
  });
  it('puts the minus sign before the currency symbol', () => {
    expect(demo.money(-12.11)).toBe('-£12.11');
  });
});

describe('esc', () => {
  it('escapes HTML-significant characters', () => {
    expect(demo.esc(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });
  it('treats null and undefined as empty and stringifies numbers', () => {
    expect(demo.esc(null)).toBe('');
    expect(demo.esc(undefined)).toBe('');
    expect(demo.esc(42)).toBe('42');
  });
});

describe('session state', () => {
  it('returns the empty state when nothing is stored', () => {
    expect(demo.readState()).toEqual({ bannerDismissed: false, accounts: {}, transactions: {} });
  });
  it('round-trips written state and merges it over the defaults', () => {
    demo.writeState({ bannerDismissed: true });
    expect(demo.readState()).toEqual({ bannerDismissed: true, accounts: {}, transactions: {} });
  });
  it('falls back to the empty state when stored JSON is corrupt', () => {
    sessionStorage.setItem('meridian-demo-state', '{not json');
    expect(demo.readState().bannerDismissed).toBe(false);
  });
  it('resetState clears stored state', () => {
    demo.writeState({ bannerDismissed: true });
    demo.resetState();
    expect(demo.readState().bannerDismissed).toBe(false);
  });
  it('tolerates unavailable storage for write and reset', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => demo.writeState({ a: 1 })).not.toThrow();
    expect(() => demo.resetState()).not.toThrow();
  });
});

describe('loadJSON / loadAccounts', () => {
  it('fetches data/<name>.json once and caches the promise', async () => {
    const fetchMock = stubFetch();
    const first = await demo.loadJSON('notifications');
    const second = await demo.loadJSON('notifications');
    expect(first).toBe(second);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('data/notifications.json');
  });
  it('rejects with the HTTP status when the response is not ok', async () => {
    stubFetch({ accounts: { ok: false, status: 404 } });
    await expect(demo.loadJSON('accounts')).rejects.toThrow('Could not load accounts.json (404)');
  });
  it('applies session overrides on top of the account data', async () => {
    stubFetch();
    demo.writeState({ accounts: { classic: { balance: 1, available: 2 } }, transactions: {}, bannerDismissed: false });
    const { accounts } = await demo.loadAccounts();
    const classic = accounts.find((a) => a.id === 'classic');
    expect(classic).toMatchObject({ balance: 1, available: 2, name: 'Classic account' });
    expect(accounts.find((a) => a.id === 'esaver').balance).toBe(readData('accounts').accounts[1].balance);
  });
});

describe('showToast', () => {
  it('creates one polite status region and replaces the previous message', () => {
    demo.showToast('first');
    demo.showToast('second');
    const regions = document.querySelectorAll('#toast-region');
    expect(regions).toHaveLength(1);
    expect(regions[0].getAttribute('role')).toBe('status');
    expect(regions[0].getAttribute('aria-live')).toBe('polite');
    expect(regions[0].querySelectorAll('.toast')).toHaveLength(1);
    expect(regions[0].textContent).toBe('second');
  });
  it('renders the message as text, not markup', () => {
    demo.showToast('<img src=x onerror=alert(1)>');
    expect(document.querySelector('.toast img')).toBeNull();
  });
  it('clears itself after five seconds, restarting the timer for a newer toast', () => {
    vi.useFakeTimers();
    demo.showToast('one');
    vi.advanceTimersByTime(4000);
    demo.showToast('two');
    vi.advanceTimersByTime(4000);
    expect(document.querySelector('.toast')?.textContent).toBe('two');
    vi.advanceTimersByTime(1000);
    expect(document.querySelector('.toast')).toBeNull();
  });
});

describe('initDemoLinks', () => {
  it('turns clicks on [data-demo] elements into a toast and cancels navigation', () => {
    document.body.innerHTML = '<a href="#x" data-demo="FAQs"><span id="inner">FAQs</span></a><a id="plain" href="#y">plain</a>';
    demo.initDemoLinks();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.getElementById('inner').dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector('.toast').textContent).toBe('Demonstration only: "FAQs" is not part of this demo.');
  });
  it('falls back to the link text when data-demo is empty and ignores other links', () => {
    document.body.innerHTML = '<a href="#x" data-demo> Travel </a><a id="plain" href="#y">plain</a>';
    demo.initDemoLinks();
    document.querySelector('[data-demo]').click();
    expect(document.querySelector('.toast').textContent).toContain('"Travel"');
    const other = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.getElementById('plain').dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
  });
});

describe('openMoneyDialog', () => {
  let accounts;
  let onDone;
  const open = (kind, id) =>
    demo.openMoneyDialog(
      kind,
      accounts.find((a) => a.id === id),
      accounts,
      onDone,
    );
  const submit = (amount, dest) => {
    const dialog = document.getElementById('demo-dialog');
    if (dest) dialog.querySelector('#demo-to').value = dest;
    dialog.querySelector('#demo-amount').value = amount;
    dialog.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
  };
  const error = () => document.getElementById('demo-error').textContent;

  beforeEach(() => {
    accounts = structuredClone(readData('accounts').accounts);
    onDone = vi.fn();
  });

  it('offers the fictional payees for a payment from a current account', () => {
    open('payment', 'classic');
    const dialog = document.getElementById('demo-dialog');
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('h2').textContent).toBe('Make a payment');
    const labels = [...dialog.querySelectorAll('#demo-to option')].map((o) => o.textContent);
    expect(labels).toHaveLength(4);
    expect(labels.every((l) => l.endsWith('(fictional payee)'))).toBe(true);
    expect(dialog.querySelector('.btn[type=submit]').textContent).toBe('Confirm demo payment');
  });

  it('lists the other accounts as transfer destinations', () => {
    open('transfer', 'classic');
    const values = [...document.querySelectorAll('#demo-to option')].map((o) => o.value);
    expect(values).toEqual(['acct:esaver', 'acct:platinum']);
    expect(document.querySelector('h2').textContent).toBe('Make a transfer');
  });

  it('pays a credit card from the current account', () => {
    open('payment', 'platinum');
    expect(document.querySelector('h2').textContent).toBe('Pay credit card');
    expect([...document.querySelectorAll('#demo-to option')].map((o) => o.value)).toEqual(['acct:platinum']);
    expect(document.querySelector('.field').textContent).toContain('Classic account');
  });

  it('escapes account names that contain markup', () => {
    accounts[0].name = '<b>Bold</b>';
    open('payment', 'classic');
    expect(document.querySelector('#demo-dialog b')).toBeNull();
  });

  it.each([
    ['', 'Enter an amount greater than £0.00.'],
    ['0', 'Enter an amount greater than £0.00.'],
    ['-5', 'Enter an amount greater than £0.00.'],
  ])('rejects an invalid amount %j', (value, message) => {
    open('payment', 'classic');
    submit(value);
    expect(error()).toBe(message);
    expect(onDone).not.toHaveBeenCalled();
    expect(document.getElementById('demo-dialog').open).toBe(true);
  });

  it('rejects an amount above the available funds', () => {
    open('payment', 'classic');
    submit('768.01');
    expect(error()).toBe('That is more than the £768.00 available in this demonstration.');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('records a payment to a payee in session state and reports completion', () => {
    open('payment', 'classic');
    submit('68.00', 'payee:Britannia Gas PLC');
    const state = demo.readState();
    expect(state.accounts.classic).toMatchObject({ balance: 762, available: 700 });
    expect(state.accounts.classic.latest).toEqual({ when: 'Just now', description: 'Britannia Gas PLC', amount: -68 });
    expect(state.transactions.classic[0]).toMatchObject({ type: 'DD', moneyOut: 68, moneyIn: null, balance: 762 });
    expect(onDone).toHaveBeenCalledOnce();
    expect(document.getElementById('demo-dialog').open).toBe(false);
    expect(document.querySelector('.toast').textContent).toBe('Demonstration only: £68.00 paid using fictional data.');
  });

  it('moves money between two accounts and writes both sides', () => {
    open('transfer', 'classic');
    submit('100', 'acct:esaver');
    const state = demo.readState();
    expect(state.accounts.classic.balance).toBe(730);
    expect(state.accounts.esaver).toMatchObject({ balance: 2231.15, available: null });
    expect(state.transactions.classic[0].description).toBe('Transfer to eSaver');
    expect(state.transactions.esaver[0]).toMatchObject({ description: 'Transfer from Classic account', moneyIn: 100, moneyOut: null });
    expect(document.querySelector('.toast').textContent).toContain('transferred');
  });

  it('accumulates simulated transactions newest first', () => {
    open('payment', 'classic');
    submit('1', 'payee:Britannia Gas PLC');
    open('payment', 'classic');
    submit('2', 'payee:Thames Water Services');
    expect(demo.readState().transactions.classic.map((t) => t.moneyOut)).toEqual([2, 1]);
  });

  it('shows an error and keeps the dialog open when the destination is unknown', () => {
    open('transfer', 'classic');
    const select = document.getElementById('demo-to');
    select.insertAdjacentHTML('beforeend', '<option value="acct:ghost">ghost</option>');
    submit('5', 'acct:ghost');
    expect(error()).toBe('Something went wrong with the demonstration. Please try again.');
    expect(onDone).not.toHaveBeenCalled();
    expect(demo.readState().accounts).toEqual({});
  });

  it('closes from Cancel and from a click on the backdrop, then empties itself', () => {
    open('payment', 'classic');
    document.querySelector('[data-close]').click();
    const dialog = document.getElementById('demo-dialog');
    expect(dialog.open).toBe(false);
    expect(dialog.innerHTML).toBe('');

    open('payment', 'classic');
    dialog.click();
    expect(dialog.open).toBe(false);
  });

  it('does not close when the click lands inside the dialog', () => {
    open('payment', 'classic');
    document.querySelector('.demo-dialog__inner').click();
    expect(document.getElementById('demo-dialog').open).toBe(true);
  });

  it('reuses a single dialog element across openings', async () => {
    open('payment', 'classic');
    document.querySelector('[data-close]').click();
    await flush();
    open('transfer', 'classic');
    expect(document.querySelectorAll('#demo-dialog')).toHaveLength(1);
  });
});
