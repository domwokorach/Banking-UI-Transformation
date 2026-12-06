// Generates the fictional, deterministic transaction data in public/data/transactions.json.
// Run: node tools/generate-data.js
const fs = require('fs');
const path = require('path');

// [date, description, type, in, out, detail]
const upcoming = [
  ['2026-12-08', 'Harbour Coffee Roasters, Cambridge', 'DD', 0, 29.99, 'Direct debit, monthly coffee subscription.'],
  ['2026-12-09', 'Northgate Grocers, Dean Street', 'DD', 0, 14.89, 'Direct debit, weekly grocery box.'],
  ['2026-12-10', 'Arden & Sons Watchmakers', 'DD', 0, 19.95, 'Direct debit, watch service plan.'],
];
const seed = [
  ['Orchard Electronics, Covent Garden', 'DR', 0, 299.99, 'Debit card purchase, Orchard Electronics.'],
  ['Northgate Grocers, Dean Street', ')))', 0, 14.89, 'Contactless payment.'],
  ['Eat Well Cafe, Oxford St', ')))', 0, 3.68, 'Contactless payment.'],
  ['Meridian Group Personal Loan', 'DD', 0, 109.1, 'Direct debit, loan repayment ref ML-0042.'],
  ['Razorfin Group Ltd', 'CR', 595.18, 0, 'Salary credit, Razorfin Group Ltd.'],
  ['Britannia Gas PLC', 'DD', 0, 248.19, 'Direct debit, gas and electricity.'],
  ['E-On Energy Ltd', 'DD', 0, 89.48, 'Direct debit, energy.'],
  ['Hotel Chocolat, Oxford St', ')))', 0, 14.15, 'Contactless payment.'],
  ['EE & T-Mobile', 'DD', 0, 19.95, 'Direct debit, mobile contract.'],
  ['Meridian Group Mortgage', 'DD', 0, 845.38, 'Direct debit, mortgage payment.'],
  ['Razorfin Group Ltd', 'CR', 1028.18, 0, 'Salary credit, Razorfin Group Ltd.'],
  ['BT Ltd', 'DD', 0, 248.19, 'Direct debit, broadband and landline.'],
  ['Corner Bakery, Moorgate', ')))', 0, 4.2, 'Contactless payment.'],
  ['Green Line Rail', 'DR', 0, 62.4, 'Debit card purchase, season ticket.'],
  ['Transfer from eSaver', 'CR', 150.0, 0, 'Internal transfer from eSaver.'],
  ['Pinewood Pharmacy', ')))', 0, 11.35, 'Contactless payment.'],
  ['Streamly Video', 'DD', 0, 9.99, 'Direct debit, streaming subscription.'],
  ['Fitzroy Leisure Club', 'DD', 0, 34.0, 'Direct debit, gym membership.'],
  ['Marks Lane Market', ')))', 0, 27.82, 'Contactless payment.'],
  ['Cash withdrawal, Bishopsgate', 'CPT', 0, 50.0, 'Cash machine withdrawal.'],
  ['Thames Water Services', 'DD', 0, 41.6, 'Direct debit, water.'],
  ['Razorfin Group Ltd', 'CR', 1028.18, 0, 'Salary credit, Razorfin Group Ltd.'],
  ['Bluebird Books', 'DR', 0, 18.99, 'Debit card purchase.'],
  ['Council Tax, Borough of Elm', 'DD', 0, 132.0, 'Direct debit, council tax.'],
  ['Sunrise Garage, Redbourn', 'DR', 0, 45.0, 'Debit card purchase, fuel.'],
  ['Corner Bakery, Moorgate', ')))', 0, 3.9, 'Contactless payment.'],
  ['Phoenix Insurance', 'DD', 0, 22.45, 'Direct debit, contents insurance.'],
  ['Transfer to eSaver', 'TFR', 0, 200.0, 'Internal transfer to eSaver.'],
  ['Razorfin Group Ltd', 'CR', 1028.18, 0, 'Salary credit, Razorfin Group Ltd.'],
  ['Eat Well Cafe, Oxford St', ')))', 0, 7.45, 'Contactless payment.'],
  ['Orchard Electronics, Covent Garden', 'DR', 0, 79.0, 'Debit card purchase.'],
  ['Pinewood Pharmacy', ')))', 0, 6.8, 'Contactless payment.'],
  ['Harbour Coffee Roasters, Cambridge', 'DD', 0, 29.99, 'Direct debit, monthly coffee subscription.'],
  ['Britannia Gas PLC', 'DD', 0, 248.19, 'Direct debit, gas and electricity.'],
  ['Marks Lane Market', ')))', 0, 31.12, 'Contactless payment.'],
  ['Meridian Group Personal Loan', 'DD', 0, 109.1, 'Direct debit, loan repayment ref ML-0042.'],
  ['Razorfin Group Ltd', 'CR', 1028.18, 0, 'Salary credit, Razorfin Group Ltd.'],
  ['Fitzroy Leisure Club', 'DD', 0, 34.0, 'Direct debit, gym membership.'],
  ['Streamly Video', 'DD', 0, 9.99, 'Direct debit, streaming subscription.'],
  ['Bluebird Books', 'DR', 0, 12.5, 'Debit card purchase.'],
];

const r2 = (n) => Math.round(n * 100) / 100;
// Walk backwards from the closing balance so the running balance ends at £830.00.
let balance = 830.0;
let day = new Date('2026-12-05T00:00:00Z');
const previous = seed.map((row, i) => {
  const [description, type, moneyIn, moneyOut, detail] = row;
  const entry = {
    id: `p${i + 1}`,
    date: day.toISOString().slice(0, 10),
    description,
    type,
    moneyIn: moneyIn || null,
    moneyOut: moneyOut || null,
    balance: r2(balance),
    detail,
  };
  balance = r2(balance - moneyIn + moneyOut);
  day = new Date(day.getTime() - (i % 3 === 2 ? 2 : 1) * 86400000);
  return entry;
});

// ---- eSaver and credit card histories, walked back from their closing balances ----
function walk(rows, closing, startDate, stepDays) {
  let bal = closing;
  let d = new Date(startDate + 'T00:00:00Z');
  return rows.map((row, i) => {
    const [description, type, moneyIn, moneyOut, detail] = row;
    const e = {
      id: `p${i + 1}`,
      date: d.toISOString().slice(0, 10),
      description,
      type,
      moneyIn: moneyIn || null,
      moneyOut: moneyOut || null,
      balance: r2(bal),
      detail,
    };
    bal = r2(bal - moneyIn + moneyOut);
    d = new Date(d.getTime() - stepDays[i % stepDays.length] * 86400000);
    return e;
  });
}
const esaver = walk(
  [
    ['Deposit from current account', 'TFR', 150.0, 0, 'Internal transfer from Classic account.'],
    ['Interest paid', 'INT', 3.41, 0, 'Monthly interest, 2.10% AER variable.'],
    ['Save the change', 'TFR', 7.34, 0, 'Round-up savings from card purchases.'],
    ['Deposit from current account', 'TFR', 200.0, 0, 'Internal transfer from Classic account.'],
    ['Withdrawal to current account', 'TFR', 0, 120.0, 'Internal transfer to Classic account.'],
    ['Interest paid', 'INT', 3.12, 0, 'Monthly interest, 2.10% AER variable.'],
    ['Deposit from current account', 'TFR', 200.0, 0, 'Internal transfer from Classic account.'],
    ['Save the change', 'TFR', 6.88, 0, 'Round-up savings from card purchases.'],
    ['Deposit from current account', 'TFR', 200.0, 0, 'Internal transfer from Classic account.'],
    ['Interest paid', 'INT', 2.95, 0, 'Monthly interest, 2.10% AER variable.'],
    ['Deposit from current account', 'TFR', 150.0, 0, 'Internal transfer from Classic account.'],
    ['Save the change', 'TFR', 5.2, 0, 'Round-up savings from card purchases.'],
  ],
  2131.15,
  '2026-11-29',
  [7, 5, 9],
);
const card = walk(
  [
    ['Shell, Redbourn', 'DR', 0, 45.0, 'Card purchase, fuel.'],
    ['Brookfield Garden Centre', 'DR', 0, 62.3, 'Card purchase.'],
    ['Payment received, thank you', 'CR', 300.0, 0, 'Payment by direct debit.'],
    ['Skyline Airways', 'DR', 0, 214.8, 'Card purchase, flights.'],
    ['Northgate Grocers, Dean Street', 'DR', 0, 38.45, 'Card purchase.'],
    ['Luna Restaurant, Soho', 'DR', 0, 71.2, 'Card purchase.'],
    ['Streamly Video', 'DR', 0, 9.99, 'Card purchase, subscription.'],
    ['Payment received, thank you', 'CR', 250.0, 0, 'Payment by direct debit.'],
    ['Orchard Electronics, Covent Garden', 'DR', 0, 159.0, 'Card purchase.'],
    ['Pinewood Pharmacy', 'DR', 0, 14.62, 'Card purchase.'],
    ['Green Line Rail', 'DR', 0, 62.4, 'Card purchase.'],
    ['Bluebird Books', 'DR', 0, 23.98, 'Card purchase.'],
  ],
  -831.15,
  '2026-12-05',
  [1, 2, 3],
);
// Credit-card balances are negative when owed; purchases reduce the balance, payments raise it.
// walk() subtracts money in / adds money out when stepping back, which is correct for both.

const out = {
  accounts: {
    classic: {
      upcoming: upcoming.map(([date, description, type, , moneyOut, detail], i) => ({
        id: `u${i + 1}`,
        date,
        description,
        type,
        moneyIn: null,
        moneyOut,
        detail,
      })),
      previous,
      directDebits: [
        {
          payee: 'Harbour Coffee Roasters',
          reference: 'HCR-1180',
          amount: 29.99,
          frequency: 'Monthly',
          next: '2026-12-08',
          kind: 'Direct debit',
        },
        { payee: 'Northgate Grocers', reference: 'NG-2231', amount: 14.89, frequency: 'Weekly', next: '2026-12-09', kind: 'Direct debit' },
        {
          payee: 'Arden & Sons Watchmakers',
          reference: 'ASW-77',
          amount: 19.95,
          frequency: 'Monthly',
          next: '2026-12-10',
          kind: 'Direct debit',
        },
        {
          payee: 'Meridian Group Mortgage',
          reference: 'MGM-9034',
          amount: 845.38,
          frequency: 'Monthly',
          next: '2027-01-01',
          kind: 'Standing order',
        },
        {
          payee: 'Transfer to eSaver',
          reference: 'SAVE-01',
          amount: 200.0,
          frequency: 'Monthly',
          next: '2026-12-28',
          kind: 'Standing order',
        },
      ],
    },
    esaver: {
      upcoming: [
        {
          id: 'u1',
          date: '2026-12-28',
          description: 'Deposit from current account',
          type: 'TFR',
          moneyIn: 200.0,
          moneyOut: null,
          detail: 'Standing order from Classic account.',
        },
      ],
      previous: esaver,
      directDebits: [
        {
          payee: 'Transfer from Classic account',
          reference: 'SAVE-01',
          amount: 200.0,
          frequency: 'Monthly',
          next: '2026-12-28',
          kind: 'Standing order',
        },
      ],
    },
    platinum: {
      upcoming: [
        {
          id: 'u1',
          date: '2026-12-07',
          description: 'Minimum payment due',
          type: 'DD',
          moneyIn: 50.0,
          moneyOut: null,
          detail: 'Direct debit of the minimum amount due.',
        },
      ],
      previous: card,
      directDebits: [
        {
          payee: 'Platinum card repayment',
          reference: 'PLAT-DD',
          amount: 50.0,
          frequency: 'Monthly',
          next: '2026-12-07',
          kind: 'Direct debit',
        },
      ],
    },
  },
};
fs.writeFileSync(path.join(__dirname, '..', 'public', 'data', 'transactions.json'), JSON.stringify(out, null, 2) + '\n');
console.log('Wrote transactions for', Object.keys(out.accounts).join(', '));
